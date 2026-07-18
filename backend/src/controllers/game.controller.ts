import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { User, Game, Achievement, UserAchievement, Transaction } from '../models';

// Helper to level up users based on XP
const calculateLevel = (xp: number): number => {
  return 1 + Math.floor(xp / 1000);
};

// Helper to check and award achievements progress
const updateAchievementsProgress = async (userId: string) => {
  const user = await User.findById(userId);
  if (!user) return;

  const userAchievements = await UserAchievement.find({ user: userId }).populate('achievement');

  for (const ua of userAchievements) {
    if (ua.unlocked) continue;

    const ach = ua.achievement as any;
    let newProgress = 0;

    if (ach.conditionType === 'wins') {
      newProgress = user.wins;
    } else if (ach.conditionType === 'games_played') {
      newProgress = user.totalGames;
    } else if (ach.conditionType === 'win_streak') {
      newProgress = user.highestStreak;
    } else if (ach.conditionType === 'extreme_win') {
      // Checked directly when game ends, but we'll sync it here
      newProgress = ua.progress; 
    }

    ua.progress = Math.min(newProgress, ach.targetValue);

    if (ua.progress >= ach.targetValue && !ua.unlocked) {
      ua.unlocked = true;
      ua.unlockedAt = new Date();

      // Award Rewards
      user.xp += ach.xpReward;
      user.coins += ach.coinsReward;

      // Log transaction
      await Transaction.create({
        user: user._id,
        type: 'earn',
        amount: ach.coinsReward,
        description: `Unlocked achievement: ${ach.title}`
      });
    }

    await ua.save();
  }

  user.level = calculateLevel(user.xp);
  await user.save();
};

export const completeGame = async (req: AuthRequest, res: Response) => {
  const { mode, type, result, score, boardSize, bombsCount, movesCount, opponentId } = req.body;

  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    // Payout formulas
    let baseCoins = 0;
    let baseXP = 0;

    if (result === 'win') {
      if (mode === 'easy') { baseCoins = 50; baseXP = 100; }
      else if (mode === 'medium') { baseCoins = 150; baseXP = 250; }
      else if (mode === 'hard') { baseCoins = 350; baseXP = 500; }
      else if (mode === 'extreme') { baseCoins = 1000; baseXP = 1500; }
    } else {
      if (mode === 'easy') { baseCoins = 5; baseXP = 10; }
      else if (mode === 'medium') { baseCoins = 15; baseXP = 25; }
      else if (mode === 'hard') { baseCoins = 35; baseXP = 50; }
      else if (mode === 'extreme') { baseCoins = 100; baseXP = 100; }
    }

    // Win Streak calculations
    if (result === 'win') {
      user.wins += 1;
      user.currentStreak += 1;
      if (user.currentStreak > user.highestStreak) {
        user.highestStreak = user.currentStreak;
      }
      // Streak Bonus
      const streakBonusCoins = user.currentStreak * 10;
      const streakBonusXP = user.currentStreak * 20;
      baseCoins += streakBonusCoins;
      baseXP += streakBonusXP;
    } else {
      user.losses += 1;
      user.currentStreak = 0;
    }

    user.totalGames += 1;
    user.xp += baseXP;
    user.coins += baseCoins;
    user.level = calculateLevel(user.xp);

    await user.save();

    // Log transaction
    if (baseCoins > 0) {
      await Transaction.create({
        user: user._id,
        type: 'earn',
        amount: baseCoins,
        description: `${mode.toUpperCase()} game finished (${result})`
      });
    }

    // Check & Unlock Extreme Winner directly if won on extreme
    if (result === 'win' && mode === 'extreme') {
      const extremeAch = await Achievement.findOne({ key: 'extreme_winner' });
      if (extremeAch) {
        const ua = await UserAchievement.findOne({ user: user._id, achievement: extremeAch._id });
        if (ua && !ua.unlocked) {
          ua.progress = 1;
          ua.unlocked = true;
          ua.unlockedAt = new Date();
          await ua.save();
          user.xp += extremeAch.xpReward;
          user.coins += extremeAch.coinsReward;
          await Transaction.create({
            user: user._id,
            type: 'earn',
            amount: extremeAch.coinsReward,
            description: `Unlocked achievement: ${extremeAch.title}`
          });
          await user.save();
        }
      }
    }

    // Update all other achievement tracks
    await updateAchievementsProgress(user._id.toString());

    // Save Game Log
    const newGame = await Game.create({
      player: user._id,
      opponent: opponentId || undefined,
      mode,
      type,
      result,
      score,
      coinsEarned: baseCoins,
      xpEarned: baseXP,
      boardSize,
      bombsCount,
      movesCount
    });

    return res.status(200).json({
      message: 'Game logged successfully',
      game: newGame,
      payout: {
        coins: baseCoins,
        xp: baseXP,
      },
      user: {
        coins: user.coins,
        xp: user.xp,
        level: user.level,
        wins: user.wins,
        losses: user.losses,
        totalGames: user.totalGames,
        currentStreak: user.currentStreak,
        highestStreak: user.highestStreak
      }
    });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

// --- Daily Rewards Calendar Setup ---
const dailyRewardsCalendar = [
  { day: 1, coins: 100, xp: 50 },
  { day: 2, coins: 150, xp: 75 },
  { day: 3, coins: 200, xp: 100 },
  { day: 4, coins: 250, xp: 125 },
  { day: 5, coins: 300, xp: 150 },
  { day: 6, coins: 400, xp: 200 },
  { day: 7, coins: 600, xp: 300 }
];

export const getDailyCheckinStatus = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    let claimable = true;
    let streak = user.consecutiveLogins || 0;

    if (user.lastDailyReward) {
      const now = new Date();
      const last = new Date(user.lastDailyReward);
      
      const nowZero = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const lastZero = new Date(last.getFullYear(), last.getMonth(), last.getDate());
      const diffDays = Math.round((nowZero.getTime() - lastZero.getTime()) / (1000 * 60 * 60 * 24));

      if (diffDays === 0) {
        claimable = false;
      } else if (diffDays > 1) {
        streak = 0; // Streak broken, resets to Day 1 on next checkin
      }
    } else {
      streak = 0;
    }

    return res.json({
      claimable,
      consecutiveLogins: streak,
      lastDailyReward: user.lastDailyReward,
      calendar: dailyRewardsCalendar
    });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

export const claimDailyCheckin = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const now = new Date();
    if (user.lastDailyReward) {
      const last = new Date(user.lastDailyReward);
      const nowZero = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const lastZero = new Date(last.getFullYear(), last.getMonth(), last.getDate());
      const diffDays = Math.round((nowZero.getTime() - lastZero.getTime()) / (1000 * 60 * 60 * 24));

      if (diffDays === 0) {
        return res.status(400).json({ message: 'Daily reward already claimed today.' });
      } else if (diffDays === 1) {
        user.consecutiveLogins = (user.consecutiveLogins % 7) + 1;
      } else {
        user.consecutiveLogins = 1;
      }
    } else {
      user.consecutiveLogins = 1;
    }

    const currentReward = dailyRewardsCalendar[user.consecutiveLogins - 1];
    const rewardCoins = currentReward.coins;
    const rewardXP = currentReward.xp;

    user.coins += rewardCoins;
    user.xp += rewardXP;
    user.lastDailyReward = now;
    user.level = calculateLevel(user.xp);
    await user.save();

    await Transaction.create({
      user: user._id,
      type: 'earn',
      amount: rewardCoins,
      description: `Claimed Day ${user.consecutiveLogins} Daily calendar reward`
    });

    return res.json({
      message: `Day ${user.consecutiveLogins} Reward claimed successfully!`,
      coinsClaimed: rewardCoins,
      xpClaimed: rewardXP,
      consecutiveLogins: user.consecutiveLogins,
      user: {
        coins: user.coins,
        xp: user.xp,
        level: user.level,
        lastDailyReward: user.lastDailyReward,
        consecutiveLogins: user.consecutiveLogins
      }
    });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

export const getLuckySpinStatus = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    let claimable = true;
    if (user.lastLuckySpin) {
      const diffHrs = (new Date().getTime() - new Date(user.lastLuckySpin).getTime()) / (1000 * 60 * 60);
      claimable = diffHrs >= 24;
    }

    return res.json({ claimable, lastLuckySpin: user.lastLuckySpin });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

export const triggerLuckySpin = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const now = new Date();
    if (user.lastLuckySpin) {
      const diffHrs = (now.getTime() - new Date(user.lastLuckySpin).getTime()) / (1000 * 60 * 60);
      if (diffHrs < 24) {
        return res.status(400).json({ message: 'Lucky spin only available once every 24 hours.' });
      }
    }

    // Prizes wheel definition
    const prizes = [
      { name: '50 Coins', coins: 50, xp: 0 },
      { name: '100 Coins', coins: 100, xp: 0 },
      { name: '250 Coins', coins: 250, xp: 0 },
      { name: '500 Coins', coins: 500, xp: 0 },
      { name: '100 XP', coins: 0, xp: 100 },
      { name: '300 XP', coins: 0, xp: 300 },
      { name: '1000 Coins Jackpot', coins: 1000, xp: 0 },
      { name: 'Mystery Box (200 XP + 200 Coins)', coins: 200, xp: 200 },
    ];

    const spinIndex = Math.floor(Math.random() * prizes.length);
    const prize = prizes[spinIndex];

    user.coins += prize.coins;
    user.xp += prize.xp;
    user.lastLuckySpin = now;
    user.level = calculateLevel(user.xp);
    await user.save();

    if (prize.coins > 0) {
      await Transaction.create({
        user: user._id,
        type: 'earn',
        amount: prize.coins,
        description: `Lucky Spin prize: ${prize.name}`
      });
    }

    return res.json({
      message: `You spun and won ${prize.name}!`,
      spinIndex,
      prize,
      user: {
        coins: user.coins,
        xp: user.xp,
        level: user.level,
        lastLuckySpin: user.lastLuckySpin
      }
    });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

// --- Store Items / Purchases ---
export interface ShopItem {
  id: string;
  name: string;
  cost: number;
  type: 'skin' | 'theme' | 'avatar' | 'color' | 'border';
  value: string; // The hex code or asset key
  description: string;
}

export const shopItems: ShopItem[] = [
  { id: 'skin_neon', name: 'Neon Cyberpunk Bomb', cost: 200, type: 'skin', value: 'neon', description: 'Glow-in-the-dark pixel bomb skin.' },
  { id: 'skin_gold', name: 'Solid Gold Bomb', cost: 1000, type: 'skin', value: 'gold', description: 'Show off your wealth with pure gold bombs.' },
  { id: 'theme_candy', name: 'Candy Land Theme', cost: 300, type: 'theme', value: 'candy', description: 'Cute pastel board configuration.' },
  { id: 'theme_matrix', name: 'Matrix Terminal Theme', cost: 500, type: 'theme', value: 'matrix', description: 'Monochrome green terminal matrix layout.' },
  { id: 'theme_lava', name: 'Volcanic Core Theme', cost: 600, type: 'theme', value: 'lava', description: 'Deep red volcanic design.' },
  { id: 'avatar_king', name: 'Royal Crown Badge', cost: 800, type: 'avatar', value: 'crown', description: 'A regal crown badge displayed on profile.' },
  { id: 'color_red', name: 'Crimson Glow Name Color', cost: 150, type: 'color', value: '#ef4444', description: 'Give your user label a fiery red glow.' },
  { id: 'color_gold', name: 'Golden Spark Name Color', cost: 500, type: 'color', value: '#f59e0b', description: 'Prestige golden halo name coloring.' },
  { id: 'color_purple', name: 'Astral Purple Name Color', cost: 250, type: 'color', value: '#a855f7', description: 'Deep violet name coloring.' },
  { id: 'border_neon', name: 'Neon Cyberpunk Border', cost: 300, type: 'border', value: 'neon_border', description: 'Neon outline overlay frame for profile.' },
  { id: 'border_gold', name: 'Solid Gold Border', cost: 1000, type: 'border', value: 'gold_border', description: 'Royal golden outline frame for profile.' }
];

export const getShopItems = async (req: AuthRequest, res: Response) => {
  return res.json(shopItems);
};

export const purchaseShopItem = async (req: AuthRequest, res: Response) => {
  const { itemId } = req.body;
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });

    const item = shopItems.find(i => i.id === itemId);
    if (!item) return res.status(404).json({ message: 'Item not found in database catalog' });

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    // Check if already purchased
    if (item.type === 'skin' && user.unlockedSkins.includes(item.value)) {
      return res.status(400).json({ message: 'Item already purchased.' });
    }
    if (item.type === 'theme' && user.unlockedThemes.includes(item.value)) {
      return res.status(400).json({ message: 'Item already purchased.' });
    }
    if (item.type === 'avatar' && user.unlockedAvatars.includes(item.value)) {
      return res.status(400).json({ message: 'Item already purchased.' });
    }
    if (item.type === 'border' && user.unlockedBorders.includes(item.value)) {
      return res.status(400).json({ message: 'Item already purchased.' });
    }
    if (item.type === 'color' && user.activeNameColor === item.value) {
      return res.status(400).json({ message: 'Item already purchased and active.' });
    }

    if (user.coins < item.cost) {
      return res.status(400).json({ message: 'Insufficient coins balance.' });
    }

    // Subtract Coins
    user.coins -= item.cost;

    // Unlock
    if (item.type === 'skin') {
      user.unlockedSkins.push(item.value);
    } else if (item.type === 'theme') {
      user.unlockedThemes.push(item.value);
    } else if (item.type === 'avatar') {
      user.unlockedAvatars.push(item.value);
    } else if (item.type === 'border') {
      user.unlockedBorders.push(item.value);
    } else if (item.type === 'color') {
      user.activeNameColor = item.value; // Name color applies instantly
    }

    await user.save();

    await Transaction.create({
      user: user._id,
      type: 'spend',
      amount: item.cost,
      description: `Purchased shop item: ${item.name}`
    });

    return res.json({
      message: `Successfully unlocked ${item.name}!`,
      user: {
        coins: user.coins,
        unlockedSkins: user.unlockedSkins,
        unlockedThemes: user.unlockedThemes,
        unlockedAvatars: user.unlockedAvatars,
        unlockedBorders: user.unlockedBorders,
        activeNameColor: user.activeNameColor
      }
    });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

export const updateActiveCosmetics = async (req: AuthRequest, res: Response) => {
  const { skin, theme, avatar, nameColor } = req.body;
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (skin && user.unlockedSkins.includes(skin)) user.activeSkin = skin;
    if (theme && user.unlockedThemes.includes(theme)) user.activeTheme = theme;
    if (avatar && user.unlockedAvatars.includes(avatar)) user.activeAvatar = avatar;
    if (nameColor) user.activeNameColor = nameColor; // Free to set back to default, or from shop

    await user.save();
    return res.json({ message: 'Cosmetics updated successfully', user });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

// --- Leaderboards ---
export const getLeaderboards = async (req: AuthRequest, res: Response) => {
  try {
    // top coins, top level, top streak
    const topCoins = await User.find({}).sort({ coins: -1 }).limit(10).select('username avatar level coins activeNameColor');
    const topXP = await User.find({}).sort({ xp: -1 }).limit(10).select('username avatar level xp activeNameColor');
    const topStreak = await User.find({}).sort({ highestStreak: -1 }).limit(10).select('username avatar level highestStreak activeNameColor');

    // weekly leaderboard - games completed in last 7 days grouped by wins
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const weekly = await Game.aggregate([
      { $match: { completedAt: { $gte: sevenDaysAgo }, result: 'win' } },
      { $group: { _id: '$player', winCount: { $sum: 1 } } },
      { $sort: { winCount: -1 } },
      { $limit: 10 },
      { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
      { $unwind: '$user' },
      {
        $project: {
          username: '$user.username',
          avatar: '$user.avatar',
          level: '$user.level',
          winCount: 1,
          activeNameColor: '$user.activeNameColor'
        }
      }
    ]);

    return res.json({ topCoins, topXP, topStreak, weekly });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

// --- Phase 1: Game Start API ---
export const startGame = async (req: AuthRequest, res: Response) => {
  const { difficulty = 'easy', gameType = 'hidden-bomb' } = req.body;

  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    // Grid config
    const difficultySettings = {
      easy: { size: 5, bombs: 1 },
      medium: { size: 7, bombs: 3 },
      hard: { size: 10, bombs: 8 },
      extreme: { size: 15, bombs: 20 }
    };

    const config = difficultySettings[difficulty as keyof typeof difficultySettings] || difficultySettings.easy;
    const size = config.size;
    const bombs = config.bombs;

    // Generate grid & bombs randomly
    const bombPositions: { row: number; col: number }[] = [];
    const grid: any[] = [];

    // Setup coordinates
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        grid.push({ row: r, col: c, revealed: false });
      }
    }

    // Pick bomb spots
    while (bombPositions.length < bombs) {
      const row = Math.floor(Math.random() * size);
      const col = Math.floor(Math.random() * size);
      const exists = bombPositions.some(p => p.row === row && p.col === col);
      if (!exists) {
        bombPositions.push({ row, col });
      }
    }

    // Save initial active game state
    const newGame = await Game.create({
      player: user._id,
      mode: difficulty,
      type: 'single',
      result: 'active',
      boardSize: size,
      bombsCount: bombs,
      movesCount: 0,
      gameType,
      duration: 0,
      grid,
      bombPositions,
      safeTiles: (size * size) - bombs,
      openedTiles: []
    });

    // Client grid with bomb flags
    const clientGrid = grid.map(cell => {
      // Calculate adjacent bomb count for client
      let adjacentBombs = 0;
      const isCellBomb = bombPositions.some(p => p.row === cell.row && p.col === cell.col);
      if (!isCellBomb) {
        for (let i = -1; i <= 1; i++) {
          for (let j = -1; j <= 1; j++) {
            const nr = cell.row + i;
            const nc = cell.col + j;
            if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
              const isNeighborBomb = bombPositions.some(p => p.row === nr && p.col === nc);
              if (isNeighborBomb) adjacentBombs++;
            }
          }
        }
      }
      return { ...cell, isBomb: isCellBomb, adjacentBombs };
    });

    return res.status(201).json({
      gameId: newGame._id,
      grid: clientGrid,
      safeTiles: (size * size) - bombs,
      bombsCount: bombs,
      difficulty
    });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

// --- Phase 1: Game Finish API ---
export const finishGame = async (req: AuthRequest, res: Response) => {
  const { gameId, result, duration, openedTiles } = req.body;

  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });

    const activeGame = await Game.findById(gameId);
    if (!activeGame) return res.status(404).json({ message: 'Game instance not found.' });

    if (activeGame.player.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Unauthorized action on this game.' });
    }

    if (activeGame.result !== 'active') {
      return res.status(400).json({ message: 'This match has already been completed.' });
    }

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    // Anti-cheat verification
    const bombPositions = activeGame.bombPositions as { row: number; col: number }[];
    const clickedBomb = openedTiles.some((tile: any) =>
      bombPositions.some(b => b.row === tile.row && b.col === tile.col)
    );

    let verifiedResult = result;
    if (clickedBomb && result === 'win') {
      // Cheat check
      verifiedResult = 'loss';
    }

    // Base payout calculation
    let baseCoins = 0;
    let baseXP = 0;
    const mode = activeGame.mode;

    if (verifiedResult === 'win') {
      if (mode === 'easy') { baseCoins = 50; baseXP = 100; }
      else if (mode === 'medium') { baseCoins = 150; baseXP = 250; }
      else if (mode === 'hard') { baseCoins = 350; baseXP = 500; }
      else if (mode === 'extreme') { baseCoins = 1000; baseXP = 1500; }
    } else {
      if (mode === 'easy') { baseCoins = 5; baseXP = 10; }
      else if (mode === 'medium') { baseCoins = 15; baseXP = 25; }
      else if (mode === 'hard') { baseCoins = 35; baseXP = 50; }
      else if (mode === 'extreme') { baseCoins = 100; baseXP = 100; }
    }

    // Win Streak updates
    if (verifiedResult === 'win') {
      user.wins += 1;
      user.currentStreak += 1;
      if (user.currentStreak > user.highestStreak) {
        user.highestStreak = user.currentStreak;
      }
      // Streak Bonus
      const streakBonusCoins = user.currentStreak * 10;
      const streakBonusXP = user.currentStreak * 20;
      baseCoins += streakBonusCoins;
      baseXP += streakBonusXP;
    } else {
      user.losses += 1;
      user.currentStreak = 0;
    }

    user.totalGames += 1;
    user.xp += baseXP;
    user.coins += baseCoins;
    user.level = calculateLevel(user.xp);
    await user.save();

    // Log transaction
    if (baseCoins > 0) {
      await Transaction.create({
        user: user._id,
        type: 'earn',
        amount: baseCoins,
        description: `${mode.toUpperCase()} Hidden Bomb game (${verifiedResult})`
      });
    }

    // Extreme Winner achievement check
    if (verifiedResult === 'win' && mode === 'extreme') {
      const extremeAch = await Achievement.findOne({ key: 'extreme_winner' });
      if (extremeAch) {
        const ua = await UserAchievement.findOne({ user: user._id, achievement: extremeAch._id });
        if (ua && !ua.unlocked) {
          ua.progress = 1;
          ua.unlocked = true;
          ua.unlockedAt = new Date();
          await ua.save();
          user.xp += extremeAch.xpReward;
          user.coins += extremeAch.coinsReward;
          await Transaction.create({
            user: user._id,
            type: 'earn',
            amount: extremeAch.coinsReward,
            description: `Unlocked achievement: ${extremeAch.title}`
          });
          await user.save();
        }
      }
    }

    // Update remaining achievements progress
    await updateAchievementsProgress(user._id.toString());

    // Update Game record
    activeGame.result = verifiedResult;
    activeGame.duration = duration;
    activeGame.openedTiles = openedTiles;
    activeGame.movesCount = openedTiles.length;
    activeGame.coinsEarned = baseCoins;
    activeGame.xpEarned = baseXP;
    activeGame.completedAt = new Date();
    await activeGame.save();

    return res.status(200).json({
      message: 'Game completed successfully',
      game: activeGame,
      coinsEarned: baseCoins,
      xpEarned: baseXP,
      user: {
        coins: user.coins,
        xp: user.xp,
        level: user.level,
        wins: user.wins,
        losses: user.losses,
        totalGames: user.totalGames,
        currentStreak: user.currentStreak,
        highestStreak: user.highestStreak
      }
    });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

// --- Phase 2: Game History API (With Filters, Search, Pagination, & Statistics) ---
export const getGameHistory = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });

    const { page = 1, limit = 10, mode, result, durationMax, search } = req.query;

    const query: any = { player: req.user.id, result: { $ne: 'active' } };

    if (mode) {
      query.mode = mode;
    }
    if (result) {
      query.result = result;
    }
    if (durationMax) {
      query.duration = { $lte: Number(durationMax) };
    }
    if (search) {
      query.$or = [
        { gameType: { $regex: search as string, $options: 'i' } },
        { mode: { $regex: search as string, $options: 'i' } }
      ];
    }

    const totalMatches = await Game.countDocuments(query);
    const skip = (Number(page) - 1) * Number(limit);

    const history = await Game.find(query)
      .sort({ completedAt: -1 })
      .skip(skip)
      .limit(Number(limit))
      .select('_id completedAt result mode duration coinsEarned xpEarned gameType');

    // Aggregate statistics for the filtered query
    const statsAggregate = await Game.aggregate([
      { $match: query },
      {
        $group: {
          _id: null,
          totalGames: { $sum: 1 },
          totalWins: { $sum: { $cond: [{ $eq: ['$result', 'win'] }, 1, 0] } },
          avgDuration: { $avg: '$duration' },
          totalCoins: { $sum: '$coinsEarned' },
          totalXP: { $sum: '$xpEarned' }
        }
      }
    ]);

    const stats = statsAggregate[0] || {
      totalGames: 0,
      totalWins: 0,
      avgDuration: 0,
      totalCoins: 0,
      totalXP: 0
    };

    return res.json({
      history,
      pagination: {
        total: totalMatches,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(totalMatches / Number(limit))
      },
      stats: {
        totalGames: stats.totalGames,
        winRate: stats.totalGames > 0 ? Math.round((stats.totalWins / stats.totalGames) * 100) : 0,
        avgDuration: stats.avgDuration ? Math.round(stats.avgDuration) : 0,
        totalCoinsEarned: stats.totalCoins,
        totalXPEarned: stats.totalXP
      }
    });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

// --- Phase 1: Custom Sorting Leaderboard API ---
export const getLeaderboardsRaw = async (req: AuthRequest, res: Response) => {
  try {
    // Sort by Wins
    const topWins = await User.find({})
      .sort({ wins: -1, xp: -1 })
      .limit(10)
      .select('username avatar level wins totalGames activeNameColor');

    // Sort by XP
    const topXP = await User.find({})
      .sort({ xp: -1, wins: -1 })
      .limit(10)
      .select('username avatar level xp activeNameColor');

    // Sort by Win Rate (wins / totalGames)
    const topWinRate = await User.aggregate([
      { $match: { totalGames: { $gt: 0 } } },
      {
        $addFields: {
          winRate: { $multiply: [{ $divide: ['$wins', '$totalGames'] }, 100] }
        }
      },
      { $sort: { winRate: -1, totalGames: -1 } },
      { $limit: 10 },
      {
        $project: {
          username: 1,
          avatar: 1,
          level: 1,
          wins: 1,
          totalGames: 1,
          winRate: { $round: ['$winRate', 1] },
          activeNameColor: 1
        }
      }
    ]);

    return res.json({ topWins, topXP, topWinRate });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};
