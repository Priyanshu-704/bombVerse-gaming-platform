import { Request, Response } from 'express';
import { ShopItem, Challenge, BattlePassReward, Season, Achievement, User, Game, GameCatalog } from '../models';

// --- CORE ADMIN METRICS & USER MODERATION ---
export const getMetrics = async (req: Request, res: Response) => {
  try {
    const totalUsers = await User.countDocuments();
    const totalGames = await Game.countDocuments();
    const wonGames = await Game.countDocuments({ result: 'win' });
    const winRate = totalGames > 0 ? Math.round((wonGames / totalGames) * 105) : 0; // standard mock payout win percentage
    const usersList = await User.find({}, 'coins');
    const coinsInEconomy = usersList.reduce((sum, u) => sum + (u.coins || 0), 0);

    return res.json({
      metrics: {
        totalUsers,
        totalGames,
        winRate: winRate > 100 ? 100 : winRate,
        coinsInEconomy
      }
    });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

export const getAllUsers = async (req: Request, res: Response) => {
  try {
    const { search } = req.query;
    let query: any = {};
    if (search) {
      query.username = { $regex: search as string, $options: 'i' };
    }
    const users = await User.find(query).select('-password');
    return res.json(users);
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

export const toggleBanUser = async (req: Request, res: Response) => {
  try {
    const { userId } = req.body;
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: 'User not found' });
    
    user.isBanned = !user.isBanned;
    await user.save();
    return res.json({ message: `User status changed successfully. isBanned: ${user.isBanned}`, user });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

export const resetUserScore = async (req: Request, res: Response) => {
  try {
    const { userId } = req.body;
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: 'User not found' });
    
    user.wins = 0;
    user.losses = 0;
    user.totalGames = 0;
    user.level = 1;
    user.xp = 0;
    user.currentStreak = 0;
    user.highestStreak = 0;
    await user.save();
    
    // Wipe game logs
    await Game.deleteMany({ player: userId });

    return res.json({ message: 'User stats wiped successfully', user });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

export const editUserCoins = async (req: Request, res: Response) => {
  try {
    const { userId, amount } = req.body;
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: 'User not found' });
    
    user.coins = Math.max(0, (user.coins || 0) + amount);
    await user.save();
    return res.json({ message: `User coins adjusted by ${amount}. New balance: ${user.coins}`, user });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

// --- SHOP ITEMS ADMIN CRUD ---
export const createShopItem = async (req: Request, res: Response) => {
  try {
    const item = await ShopItem.create(req.body);
    return res.json({ message: 'Shop item created successfully', item });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

export const updateShopItem = async (req: Request, res: Response) => {
  try {
    const item = await ShopItem.findOneAndUpdate({ itemId: req.params.itemId }, req.body, { new: true });
    return res.json({ message: 'Shop item updated successfully', item });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

export const deleteShopItem = async (req: Request, res: Response) => {
  try {
    await ShopItem.findOneAndDelete({ itemId: req.params.itemId });
    return res.json({ message: 'Shop item deleted successfully' });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

// --- CHALLENGES ADMIN CRUD ---
export const createChallenge = async (req: Request, res: Response) => {
  try {
    const chal = await Challenge.create(req.body);
    return res.json({ message: 'Challenge template created', chal });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

export const deleteChallenge = async (req: Request, res: Response) => {
  try {
    await Challenge.findByIdAndDelete(req.params.id);
    return res.json({ message: 'Challenge deleted successfully' });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

// --- BATTLE PASS ADMIN CRUD ---
export const createBattlePassReward = async (req: Request, res: Response) => {
  try {
    const reward = await BattlePassReward.create(req.body);
    return res.json({ message: 'Battle Pass tier reward created', reward });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

export const deleteBattlePassReward = async (req: Request, res: Response) => {
  try {
    await BattlePassReward.findByIdAndDelete(req.params.id);
    return res.json({ message: 'Battle pass tier reward deleted' });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

// --- DATABASE AUTO-SEEDER ROUTINE ---
export const seedDatabase = async (req: Request, res: Response) => {
  try {
    // 1. Seed Active Season
    const activeSeason = await Season.findOne({ isActive: true });
    if (!activeSeason) {
      const start = new Date();
      const end = new Date();
      end.setDate(end.getDate() + 30); // 30-day season length
      await Season.create({
        name: 'Season 1: Nuclear Dawn 💥',
        isActive: true,
        startDate: start,
        endDate: end
      });
    }

    // 2. Seed Shop Items
    const shopSeeds = [
      // Skins
      { itemId: 'skin_neon', name: 'Cyberpunk Neon Tile Skin', description: 'Deep tech laser tile skin.', category: 'tiles', cost: 200, currency: 'coins', rarity: 'common', previewUrl: '💻', unlockRequirement: 'None' },
      { itemId: 'skin_gold', name: 'Prestige Solid Gold Tile Skin', description: 'Prestige gold tile skin.', category: 'tiles', cost: 1000, currency: 'coins', rarity: 'legendary', previewUrl: '👑', unlockRequirement: 'None' },
      { itemId: 'bomb_toxic', name: 'Toxic Chemical Bomb', description: 'Lime hazard skull bomb skin.', category: 'bombs', cost: 150, currency: 'coins', rarity: 'rare', previewUrl: '☣️', unlockRequirement: 'None' },
      { itemId: 'bomb_nuke', name: 'Thermonuclear Warhead', description: 'Tactical missile design.', category: 'bombs', cost: 200, currency: 'gems', rarity: 'epic', previewUrl: '🚀', unlockRequirement: 'Level 10' },

      // Themes
      { itemId: 'theme_candy', name: 'Sugar Rush Candy Land', description: 'Sweet pastel colored panel.', category: 'themes', cost: 300, currency: 'coins', rarity: 'rare', previewUrl: '🍬', unlockRequirement: 'None' },
      { itemId: 'theme_matrix', name: 'Matrix Terminal Grid', description: 'Deep cyber terminal grid layout.', category: 'themes', cost: 500, currency: 'coins', rarity: 'epic', previewUrl: '📟', unlockRequirement: 'None' },
      { itemId: 'theme_lava', name: 'Molcanic Core Obsidian', description: 'Molten orange volcanic view.', category: 'themes', cost: 600, currency: 'coins', rarity: 'epic', previewUrl: '🌋', unlockRequirement: 'None' },

      // Name colors
      { itemId: 'color_red', name: 'Crimson Ember Glow', description: 'Vibrant crimson name formatting.', category: 'name_colors', cost: 150, currency: 'coins', rarity: 'rare', previewUrl: '🔴', unlockRequirement: 'None' },
      { itemId: 'color_gold', name: 'Halo Sun Gold', description: 'Shiny royal gold coloring.', category: 'name_colors', cost: 500, currency: 'coins', rarity: 'legendary', previewUrl: '🟡', unlockRequirement: 'None' },
      { itemId: 'color_purple', name: 'Deep Nebula Violet', description: 'Vibrant violet name formatting.', category: 'name_colors', cost: 250, currency: 'coins', rarity: 'rare', previewUrl: '🟣', unlockRequirement: 'None' },

      // Borders
      { itemId: 'border_neon', name: 'Neon Cyberpunk Frame', description: 'Pulsing cyan glowing profile border.', category: 'borders', cost: 300, currency: 'coins', rarity: 'epic', previewUrl: '⚡', unlockRequirement: 'Level 10' },
      { itemId: 'border_gold', name: 'Prestige Solid Gold Frame', description: 'Royal shining gold border frame.', category: 'borders', cost: 1000, currency: 'coins', rarity: 'legendary', previewUrl: '👑', unlockRequirement: 'Level 25' },

      // Effects
      { itemId: 'effect_laser', name: 'Hyper Laser Beam Explosion', description: 'Neon laser sweep upon game win.', category: 'effects', cost: 100, currency: 'gems', rarity: 'epic', previewUrl: '📡', unlockRequirement: 'None' },
      { itemId: 'effect_confetti', name: 'Royal Celebration Confetti', description: 'Rain falling confetti colors.', category: 'effects', cost: 150, currency: 'coins', rarity: 'rare', previewUrl: '🎉', unlockRequirement: 'None' }
    ];

    for (const s of shopSeeds) {
      const exists = await ShopItem.findOne({ itemId: s.itemId });
      if (!exists) {
        await ShopItem.create(s);
      }
    }

    // 3. Seed Achievements
    const achSeeds = [
      { key: 'win_5_games', title: 'Rookie Sweeper', description: 'Secure victory in 5 games on any difficulty.', conditionType: 'wins', targetValue: 5, xpReward: 200, coinsReward: 100 },
      { key: 'win_50_games', title: 'Elite Sapper', description: 'Secure victory in 50 games.', conditionType: 'wins', targetValue: 50, xpReward: 1500, coinsReward: 500 },
      { key: 'games_played_10', title: 'Grid Explorer', description: 'Complete 10 total games.', conditionType: 'games_played', targetValue: 10, xpReward: 150, coinsReward: 50 },
      { key: 'win_streak_5', title: 'Unstoppable Sweeper', description: 'Reach a win streak of 5.', conditionType: 'win_streak', targetValue: 5, xpReward: 600, coinsReward: 300 }
    ];

    for (const a of achSeeds) {
      const exists = await Achievement.findOne({ key: a.key });
      if (!exists) {
        await Achievement.create(a);
      }
    }

    // 4. Seed Challenge templates
    const chalSeeds = [
      { title: 'Victory Rush', description: 'Win 3 games of Hidden Bomb', type: 'daily', targetType: 'win_games', targetValue: 3, coinsReward: 150, gemsReward: 2, xpReward: 100 },
      { title: 'Sapper Workout', description: 'Play 5 games of Hidden Bomb', type: 'daily', targetType: 'play_games', targetValue: 5, coinsReward: 100, gemsReward: 1, xpReward: 80 },
      { title: 'Lightning Clear', description: 'Win a game in under 45 seconds', type: 'daily', targetType: 'duration', targetValue: 45, coinsReward: 200, gemsReward: 3, xpReward: 150 },
      { title: 'XP Grindhouse', description: 'Earn 2,500 total XP from games', type: 'weekly', targetType: 'xp_earned', targetValue: 2500, coinsReward: 500, gemsReward: 10, xpReward: 500 },
      { title: 'Gold Diggers', description: 'Collect 1,000 coins from matches', type: 'weekly', targetType: 'collect_coins', targetValue: 1000, coinsReward: 400, gemsReward: 8, xpReward: 400 }
    ];

    for (const c of chalSeeds) {
      const exists = await Challenge.findOne({ title: c.title });
      if (!exists) {
        await Challenge.create(c);
      }
    }

    // 5. Seed Battle Pass Rewards (Tiers 1 to 20)
    for (let t = 1; t <= 20; t++) {
      // Free Track
      const freeExists = await BattlePassReward.findOne({ tier: t, track: 'free' });
      if (!freeExists) {
        let rewardType: 'coins' | 'gems' | 'avatar' | 'theme' | 'title' | 'border' | 'effect' = 'coins';
        let rewardValue = '100';
        let rewardLabel = '100 Coins';

        if (t === 5) { rewardType = 'avatar'; rewardValue = 'avatar_soldier'; rewardLabel = 'Sapper Soldier Avatar'; }
        else if (t === 10) { rewardType = 'theme'; rewardValue = 'theme_candy'; rewardLabel = 'Candy Land Theme'; }
        else if (t === 15) { rewardType = 'title'; rewardValue = 'Bomb Hunter'; rewardLabel = 'Bomb Hunter Title'; }
        else if (t === 20) { rewardType = 'border'; rewardValue = 'gold_border'; rewardLabel = 'Solid Gold Border'; }
        else {
          rewardValue = String(t * 100);
          rewardLabel = `${t * 100} Coins`;
        }

        await BattlePassReward.create({ tier: t, track: 'free', rewardType, rewardValue, rewardLabel });
      }

      // Premium Track
      const premiumExists = await BattlePassReward.findOne({ tier: t, track: 'premium' });
      if (!premiumExists) {
        let rewardType: 'coins' | 'gems' | 'avatar' | 'theme' | 'title' | 'border' | 'effect' = 'gems';
        let rewardValue = '10';
        let rewardLabel = '10 Gems';

        if (t === 5) { rewardType = 'effect'; rewardValue = 'effect_laser'; rewardLabel = 'Hyper Laser Win Effect'; }
        else if (t === 10) { rewardType = 'theme'; rewardValue = 'theme_lava'; rewardLabel = 'Volcanic Obsidian Theme'; }
        else if (t === 15) { rewardType = 'title'; rewardValue = 'Danger Master'; rewardLabel = 'Danger Master Title'; }
        else if (t === 20) { rewardType = 'border'; rewardValue = 'neon_border'; rewardLabel = 'Neon Cyberpunk Border'; }
        else {
          rewardValue = String(t * 10);
          rewardLabel = `${t * 10} Gems`;
        }

        await BattlePassReward.create({ tier: t, track: 'premium', rewardType, rewardValue, rewardLabel });
      }
    }
    // 6. Seed Game Catalog
    const gameCatalogSeeds = [
      {
        gameId: 'hidden-bomb',
        name: 'Hidden Bomb – Live or Die',
        slug: 'hidden-bomb',
        description: 'Uncover grid safe cells without triggering hidden explosive devices.',
        thumbnail: 'https://images.unsplash.com/photo-1614064641938-3bbee52942c7?auto=format&fit=crop&w=400&q=80',
        banner: 'https://images.unsplash.com/photo-1614064641938-3bbee52942c7?auto=format&fit=crop&w=1200&q=80',
        category: 'Puzzle',
        difficulty: 'medium',
        status: 'active',
        supportedModes: ['single', 'multi', 'ai', 'ranked'],
        releaseVersion: '1.0.0',
        estimatedDuration: 5,
        playerCount: '1-2 Players'
      },
      {
        gameId: 'rock-paper-scissors',
        name: 'Rock Paper Scissors',
        slug: 'rock-paper-scissors',
        description: 'Classic hand showdown game. Compete against AI or in ranked multiplayer rooms.',
        thumbnail: 'https://images.unsplash.com/photo-1534796636912-3b95b3ab5986?auto=format&fit=crop&w=400&q=80',
        banner: 'https://images.unsplash.com/photo-1534796636912-3b95b3ab5986?auto=format&fit=crop&w=1200&q=80',
        category: 'Strategy',
        difficulty: 'easy',
        status: 'active',
        supportedModes: ['single', 'multi', 'ai', 'ranked'],
        releaseVersion: '1.0.0',
        estimatedDuration: 2,
        playerCount: '1-2 Players'
      },
      {
        gameId: 'memory-match',
        name: 'Memory Match',
        slug: 'memory-match',
        description: 'Flip cards and find matches within grids. Challenges visual short-term recall.',
        thumbnail: 'https://images.unsplash.com/photo-1606167668584-78701c57f13d?auto=format&fit=crop&w=400&q=80',
        banner: 'https://images.unsplash.com/photo-1606167668584-78701c57f13d?auto=format&fit=crop&w=1200&q=80',
        category: 'Casual',
        difficulty: 'medium',
        status: 'active',
        supportedModes: ['single', 'multi'],
        releaseVersion: '1.0.0',
        estimatedDuration: 3,
        playerCount: '1-2 Players'
      },
      {
        gameId: 'tic-tac-toe',
        name: 'Tic Tac Toe',
        slug: 'tic-tac-toe',
        description: 'Grid aligning matching game. Align three tokens horizontally, vertically, or diagonally.',
        thumbnail: 'https://images.unsplash.com/photo-1611195974226-a6a9be9dd763?auto=format&fit=crop&w=400&q=80',
        banner: 'https://images.unsplash.com/photo-1611195974226-a6a9be9dd763?auto=format&fit=crop&w=1200&q=80',
        category: 'Board',
        difficulty: 'easy',
        status: 'active',
        supportedModes: ['single', 'multi', 'ai', 'ranked'],
        releaseVersion: '1.0.0',
        estimatedDuration: 2,
        playerCount: '1-2 Players'
      },
      {
        gameId: 'snake',
        name: 'Snake Classic',
        slug: 'snake',
        description: 'Guide the pixel snake to eat coins without colliding into walls or the tail.',
        thumbnail: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=400&q=80',
        banner: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=1200&q=80',
        category: 'Arcade',
        difficulty: 'medium',
        status: 'active',
        supportedModes: ['single'],
        releaseVersion: '1.0.0',
        estimatedDuration: 4,
        playerCount: '1 Player'
      },
      {
        gameId: 'racing',
        name: 'Retro Racer',
        slug: 'racing',
        description: 'Endless highway racer. Dodge obstacle blocks and drive at top speeds.',
        thumbnail: 'https://images.unsplash.com/photo-1511919884226-fd3cad34687c?auto=format&fit=crop&w=400&q=80',
        banner: 'https://images.unsplash.com/photo-1511919884226-fd3cad34687c?auto=format&fit=crop&w=1200&q=80',
        category: 'Action',
        difficulty: 'hard',
        status: 'active',
        supportedModes: ['single'],
        releaseVersion: '1.0.0',
        estimatedDuration: 3,
        playerCount: '1 Player'
      }
    ];

    for (const g of gameCatalogSeeds) {
      const exists = await GameCatalog.findOne({ gameId: g.gameId });
      if (!exists) {
        await GameCatalog.create(g);
      }
    }

    return res.json({ message: 'Database successfully seeded with Season, Shop Items, Achievements, Challenges, BP Rewards, and Game Catalog!' });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};
