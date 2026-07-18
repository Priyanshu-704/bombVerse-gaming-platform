import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { User, Game, Achievement, UserAchievement, Transaction, ShopItem, Challenge, PlayerChallenge, BattlePassReward, Season } from '../models';

// --- CENTRALIZED PROGRESSION HELPERS ---
export const getLevelInfo = (totalXP: number) => {
  let level = 1;
  let xpNeeded = 1000;
  let remainingXP = totalXP;
  while (remainingXP >= xpNeeded) {
    remainingXP -= xpNeeded;
    level += 1;
    xpNeeded = level * 1000;
  }
  return { level, currentXP: remainingXP, nextLevelXP: xpNeeded };
};

export const getRankTitle = (level: number): string => {
  if (level >= 50) return 'Grandmaster';
  if (level >= 40) return 'Legend';
  if (level >= 30) return 'Master';
  if (level >= 20) return 'Elite';
  if (level >= 15) return 'Veteran';
  if (level >= 10) return 'Survivor';
  if (level >= 5) return 'Explorer';
  return 'Beginner';
};

// Check & unlock level-based cosmetics rewards
const syncLevelRewards = async (user: any) => {
  const titles = [];
  const borders = [];

  if (user.level >= 5) titles.push('Bomb Hunter');
  if (user.level >= 10) {
    titles.push('Danger Master');
    borders.push('neon_border');
  }
  if (user.level >= 15) titles.push('Bomb Slayer');
  if (user.level >= 25) borders.push('gold_border');
  if (user.level >= 30) titles.push('Legend');

  let updated = false;
  for (const t of titles) {
    if (!user.unlockedTitles.includes(t)) {
      user.unlockedTitles.push(t);
      updated = true;
    }
  }
  for (const b of borders) {
    if (!user.unlockedBorders.includes(b)) {
      user.unlockedBorders.push(b);
      updated = true;
    }
  }

  const rank = getRankTitle(user.level);
  if (user.rankTitle !== rank) {
    user.rankTitle = rank;
    updated = true;
  }

  if (updated) {
    await user.save();
  }
};

// Sync achievements tracks
export const updateAchievements = async (user: any) => {
  const userAchievements = await UserAchievement.find({ user: user._id }).populate('achievement');
  for (const ua of userAchievements) {
    if (ua.unlocked) continue;
    const ach = ua.achievement as any;
    let progress = 0;

    if (ach.conditionType === 'wins') progress = user.wins;
    else if (ach.conditionType === 'games_played') progress = user.totalGames;
    else if (ach.conditionType === 'win_streak') progress = user.highestStreak;
    else continue;

    ua.progress = Math.min(progress, ach.targetValue);
    if (ua.progress >= ach.targetValue) {
      ua.unlocked = true;
      ua.unlockedAt = new Date();
      user.coins += ach.coinsReward;
      user.xp += ach.xpReward;
      user.lifetimeCoins += ach.coinsReward;

      await Transaction.create({
        user: user._id,
        type: 'earn',
        amount: ach.coinsReward,
        currency: 'coins',
        description: `Achievement Unlocked: ${ach.title}`
      });
    }
    await ua.save();
  }
  const levelInfo = getLevelInfo(user.xp);
  user.level = levelInfo.level;
  await syncLevelRewards(user);
};

// --- CENTRALIZED REWARD ENGINE ---
export const processGameRewards = async (req: AuthRequest, res: Response) => {
  const { mode, type, result, score, duration, boardSize, bombsCount, movesCount, opponentId } = req.body;
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    let baseCoins = 0;
    let baseXP = 0;
    let baseGems = 0;
    let bpXp = 0;

    // 1. Base Payout Calculation
    if (result === 'win') {
      bpXp = 100;
      if (mode === 'easy') { baseCoins = 50; baseXP = 100; }
      else if (mode === 'medium') { baseCoins = 150; baseXP = 250; }
      else if (mode === 'hard') { baseCoins = 350; baseXP = 500; baseGems = 2; }
      else if (mode === 'extreme') { baseCoins = 1000; baseXP = 1500; baseGems = 5; }
    } else {
      bpXp = 30;
      if (mode === 'easy') { baseCoins = 5; baseXP = 10; }
      else if (mode === 'medium') { baseCoins = 15; baseXP = 25; }
      else if (mode === 'hard') { baseCoins = 35; baseXP = 50; }
      else if (mode === 'extreme') { baseCoins = 100; baseXP = 100; }
    }

    // 2. Win / Loss stats updating
    let winBonusCoins = 0;
    let streakBonusCoins = 0;
    let streakBonusXP = 0;

    if (result === 'win') {
      user.wins += 1;
      user.currentStreak += 1;
      if (user.currentStreak > user.highestStreak) {
        user.highestStreak = user.currentStreak;
      }
      winBonusCoins = Math.round(baseCoins * 0.2); // 20% win bonus
      streakBonusCoins = user.currentStreak * 10;
      streakBonusXP = user.currentStreak * 20;
    } else {
      user.losses += 1;
      user.currentStreak = 0;
    }
    user.totalGames += 1;

    // Sum payout currencies
    const finalCoins = baseCoins + winBonusCoins + streakBonusCoins;
    const finalXP = baseXP + streakBonusXP;
    const finalGems = baseGems;

    // Apply currency to user
    user.coins += finalCoins;
    user.gems += finalGems;
    user.xp += finalXP;
    user.lifetimeCoins += finalCoins;
    user.lifetimeGems += finalGems;

    // 3. Battle Pass XP progress
    user.bpXp = (user.bpXp || 0) + bpXp;
    let bpLevelUp = false;
    const bpThreshold = 500; // 500 bpXp per BP tier level
    while (user.bpXp >= bpThreshold && user.bpLevel < 20) {
      user.bpXp -= bpThreshold;
      user.bpLevel += 1;
      bpLevelUp = true;
    }

    // 4. Update Daily & Weekly Challenges
    const activePlayerChallenges = await PlayerChallenge.find({
      user: user._id,
      completed: false,
      expiresAt: { $gt: new Date() }
    }).populate('challenge');

    const completedChallengesList: string[] = [];
    for (const pc of activePlayerChallenges) {
      const chal = pc.challenge as any;
      let matched = false;

      if (chal.targetType === 'play_games') {
        pc.progress += 1;
        matched = true;
      } else if (chal.targetType === 'win_games' && result === 'win') {
        pc.progress += 1;
        matched = true;
      } else if (chal.targetType === 'duration' && result === 'win' && duration <= chal.targetValue) {
        pc.progress = chal.targetValue;
        matched = true;
      } else if (chal.targetType === 'xp_earned') {
        pc.progress += finalXP;
        matched = true;
      } else if (chal.targetType === 'collect_coins') {
        pc.progress += finalCoins;
        matched = true;
      }

      if (matched) {
        if (pc.progress >= chal.targetValue) {
          pc.completed = true;
          completedChallengesList.push(chal.title);
        }
        await pc.save();
      }
    }

    // Check level boundaries
    const originalLevel = user.level;
    const levelInfo = getLevelInfo(user.xp);
    user.level = levelInfo.level;
    const hasLeveledUp = user.level > originalLevel;

    await user.save();

    // 5. Add Transactions logs
    if (finalCoins > 0) {
      await Transaction.create({
        user: user._id,
        type: 'earn',
        amount: finalCoins,
        currency: 'coins',
        description: `Game rewards payout (${result})`
      });
    }
    if (finalGems > 0) {
      await Transaction.create({
        user: user._id,
        type: 'earn',
        amount: finalGems,
        currency: 'gems',
        description: `Game rewards gems payout (${result})`
      });
    }

    // Process all achievements
    await updateAchievements(user);

    // Save Game summary
    const gameObj = await Game.create({
      player: user._id,
      opponent: opponentId || undefined,
      mode,
      type,
      result,
      score,
      coinsEarned: finalCoins,
      xpEarned: finalXP,
      boardSize,
      bombsCount,
      movesCount,
      duration
    });

    return res.json({
      message: 'Match logged and rewards calculated',
      game: gameObj,
      rewards: {
        baseCoins,
        baseXP,
        baseGems,
        winBonusCoins,
        streakBonusCoins,
        streakBonusXP,
        totalCoins: finalCoins,
        totalXP: finalXP,
        totalGems: finalGems,
        bpXpEarned: bpXp,
        bpLevelUp,
        hasLeveledUp,
        challengesCompleted: completedChallengesList
      },
      user: {
        coins: user.coins,
        gems: user.gems,
        xp: user.xp,
        level: user.level,
        rankTitle: user.rankTitle,
        bpLevel: user.bpLevel,
        bpXp: user.bpXp
      }
    });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

// --- IN-GAME SHOP CONTROLLERS ---
export const getShopItemsList = async (req: AuthRequest, res: Response) => {
  try {
    const list = await ShopItem.find({});
    return res.json(list);
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

export const purchaseShopItem = async (req: AuthRequest, res: Response) => {
  const { itemId } = req.body;
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const item = await ShopItem.findOne({ itemId });
    if (!item) return res.status(404).json({ message: 'Shop item not found' });

    // Validate ownership
    let owned = false;
    if (item.category === 'themes') owned = user.unlockedThemes.includes(item.itemId);
    else if (item.category === 'tiles') owned = user.unlockedSkins.includes(item.itemId);
    else if (item.category === 'bombs') owned = user.unlockedSkins.includes(item.itemId);
    else if (item.category === 'avatars') owned = user.unlockedAvatars.includes(item.itemId);
    else if (item.category === 'borders') owned = user.unlockedBorders.includes(item.itemId);
    else if (item.category === 'name_colors') owned = user.unlockedColors.includes(item.itemId);
    else if (item.category === 'effects') owned = user.unlockedEffects.includes(item.itemId);
    else if (item.category === 'emojis') owned = user.unlockedEmojis.includes(item.itemId);
    else if (item.category === 'stickers') owned = user.unlockedStickers.includes(item.itemId);

    if (owned) return res.status(400).json({ message: 'Item already owned in inventory.' });

    // Validate currency
    if (item.currency === 'coins') {
      if (user.coins < item.cost) return res.status(400).json({ message: 'Insufficient coins balance.' });
      user.coins -= item.cost;
      user.totalCoinsSpent += item.cost;
    } else {
      if (user.gems < item.cost) return res.status(400).json({ message: 'Insufficient gems balance.' });
      user.gems -= item.cost;
      user.totalGemsSpent += item.cost;
    }

    // Unlock item
    if (item.category === 'themes') user.unlockedThemes.push(item.itemId);
    else if (item.category === 'tiles') user.unlockedSkins.push(item.itemId);
    else if (item.category === 'bombs') user.unlockedSkins.push(item.itemId);
    else if (item.category === 'avatars') user.unlockedAvatars.push(item.itemId);
    else if (item.category === 'borders') user.unlockedBorders.push(item.itemId);
    else if (item.category === 'name_colors') user.unlockedColors.push(item.itemId);
    else if (item.category === 'effects') user.unlockedEffects.push(item.itemId);
    else if (item.category === 'emojis') user.unlockedEmojis.push(item.itemId);
    else if (item.category === 'stickers') user.unlockedStickers.push(item.itemId);

    await user.save();

    // Log transaction
    await Transaction.create({
      user: user._id,
      type: 'spend',
      amount: item.cost,
      currency: item.currency,
      description: `Bought Shop Item: ${item.name}`
    });

    return res.json({
      message: `Successfully unlocked ${item.name}!`,
      user
    });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

// --- INVENTORY & EQUIP CONTROLLERS ---
export const getUserInventory = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    return res.json({
      themes: user.unlockedThemes,
      skins: user.unlockedSkins,
      avatars: user.unlockedAvatars,
      borders: user.unlockedBorders,
      colors: user.unlockedColors,
      effects: user.unlockedEffects,
      emojis: user.unlockedEmojis,
      stickers: user.unlockedStickers,
      titles: user.unlockedTitles,
      active: {
        theme: user.activeTheme,
        skin: user.activeSkin,
        avatar: user.activeAvatar,
        border: user.activeBorder,
        color: user.activeColor,
        effect: user.activeEffect,
        title: user.activeTitle,
        banner: user.activeBanner,
        nameColor: user.activeNameColor
      }
    });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

export const equipCosmetic = async (req: AuthRequest, res: Response) => {
  const { category, itemId } = req.body;
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (category === 'themes') {
      if (itemId === 'default' || user.unlockedThemes.includes(itemId)) user.activeTheme = itemId;
    } else if (category === 'skins') {
      if (itemId === 'default' || user.unlockedSkins.includes(itemId)) user.activeSkin = itemId;
    } else if (category === 'avatars') {
      if (itemId === 'default' || user.unlockedAvatars.includes(itemId)) user.activeAvatar = itemId;
    } else if (category === 'borders') {
      if (itemId === 'default' || user.unlockedBorders.includes(itemId)) user.activeBorder = itemId;
    } else if (category === 'colors') {
      if (user.unlockedColors.includes(itemId)) {
        user.activeColor = itemId;
        user.activeNameColor = itemId;
      }
    } else if (category === 'effects') {
      if (itemId === 'default' || user.unlockedEffects.includes(itemId)) user.activeEffect = itemId;
    } else if (category === 'titles') {
      if (user.unlockedTitles.includes(itemId)) user.activeTitle = itemId;
    } else if (category === 'banners') {
      user.activeBanner = itemId; // Banners are free/unlocked by default for now
    } else {
      return res.status(400).json({ message: 'Invalid category' });
    }

    await user.save();
    return res.json({ message: `Successfully equipped ${itemId}`, user });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

export const equipCosmeticsBulk = async (req: AuthRequest, res: Response) => {
  const { theme, skin, avatar, border, color, effect, title, banner } = req.body;
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (theme && (theme === 'default' || user.unlockedThemes.includes(theme))) user.activeTheme = theme;
    if (skin && (skin === 'default' || user.unlockedSkins.includes(skin))) user.activeSkin = skin;
    if (avatar && (avatar === 'default' || user.unlockedAvatars.includes(avatar))) user.activeAvatar = avatar;
    if (border && (border === 'default' || user.unlockedBorders.includes(border))) user.activeBorder = border;
    if (color && user.unlockedColors.includes(color)) {
      user.activeColor = color;
      user.activeNameColor = color;
    }
    if (effect && (effect === 'default' || user.unlockedEffects.includes(effect))) user.activeEffect = effect;
    if (title && user.unlockedTitles.includes(title)) user.activeTitle = title;
    if (banner) user.activeBanner = banner;

    await user.save();
    return res.json({ message: 'Profile cosmetics successfully updated', user });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

// --- CHALLENGE CONTROLLERS ---
export const getActiveChallenges = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });

    // Find or generate challenges for user
    let pcs = await PlayerChallenge.find({
      user: req.user.id,
      expiresAt: { $gt: new Date() }
    }).populate('challenge');

    if (pcs.length === 0) {
      // Find all default system challenges
      const templates = await Challenge.find({});
      const expiry = new Date();
      expiry.setDate(expiry.getDate() + 1); // 24 hours expiry
      const expiryWeekly = new Date();
      expiryWeekly.setDate(expiryWeekly.getDate() + 7); // 7 days expiry

      for (const t of templates) {
        await PlayerChallenge.create({
          user: req.user.id,
          challenge: t._id,
          progress: 0,
          completed: false,
          claimed: false,
          expiresAt: t.type === 'daily' ? expiry : expiryWeekly
        });
      }

      pcs = await PlayerChallenge.find({
        user: req.user.id,
        expiresAt: { $gt: new Date() }
      }).populate('challenge');
    }

    return res.json(pcs);
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

export const claimChallengeReward = async (req: AuthRequest, res: Response) => {
  const { playerChallengeId } = req.body;
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });
    const pc = await PlayerChallenge.findById(playerChallengeId).populate('challenge');
    if (!pc) return res.status(404).json({ message: 'Challenge tracking log not found' });

    if (pc.user.toString() !== req.user.id) return res.status(403).json({ message: 'Unauthorized claim' });
    if (!pc.completed) return res.status(400).json({ message: 'Challenge objectives not completed yet.' });
    if (pc.claimed) return res.status(400).json({ message: 'Rewards already claimed.' });

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const chal = pc.challenge as any;
    user.coins += chal.coinsReward;
    user.gems += chal.gemsReward;
    user.xp += chal.xpReward;
    user.lifetimeCoins += chal.coinsReward;
    user.lifetimeGems += chal.gemsReward;

    const levelInfo = getLevelInfo(user.xp);
    user.level = levelInfo.level;

    pc.claimed = true;
    await pc.save();
    await user.save();

    if (chal.coinsReward > 0) {
      await Transaction.create({
        user: user._id,
        type: 'earn',
        amount: chal.coinsReward,
        currency: 'coins',
        description: `Challenge Reward Claimed: ${chal.title}`
      });
    }
    if (chal.gemsReward > 0) {
      await Transaction.create({
        user: user._id,
        type: 'earn',
        amount: chal.gemsReward,
        currency: 'gems',
        description: `Challenge Reward Claimed: ${chal.title}`
      });
    }

    await updateAchievements(user);

    return res.json({
      message: `Rewards claimed for challenge: ${chal.title}`,
      user
    });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

// --- BATTLE PASS CONTROLLERS ---
export const getBattlePassInfo = async (req: AuthRequest, res: Response) => {
  try {
    const rewards = await BattlePassReward.find({}).sort({ tier: 1 });
    const activeSeason = await Season.findOne({ isActive: true });
    return res.json({ rewards, activeSeason });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

export const purchasePremiumBattlePass = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (user.hasPremiumPass) return res.status(400).json({ message: 'Premium track already unlocked.' });
    if (user.gems < 500) return res.status(400).json({ message: 'Insufficient gems. Unlocking Premium track costs 500 Gems.' });

    user.gems -= 500;
    user.totalGemsSpent += 500;
    user.hasPremiumPass = true;
    await user.save();

    await Transaction.create({
      user: user._id,
      type: 'spend',
      amount: 500,
      currency: 'gems',
      description: 'Purchased Season Battle Pass Premium Track'
    });

    return res.json({ message: 'Premium Season Pass unlocked successfully!', user });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

export const claimBattlePassReward = async (req: AuthRequest, res: Response) => {
  const { tier, track } = req.body;
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (user.bpLevel < tier) return res.status(400).json({ message: `Tier level ${tier} is not unlocked yet.` });

    if (track === 'premium' && !user.hasPremiumPass) {
      return res.status(400).json({ message: 'Premium pass registration required for this reward.' });
    }

    if (track === 'free') {
      if (user.claimedFreeTiers.includes(tier)) return res.status(400).json({ message: 'Reward already claimed.' });
      user.claimedFreeTiers.push(tier);
    } else {
      if (user.claimedPremiumTiers.includes(tier)) return res.status(400).json({ message: 'Reward already claimed.' });
      user.claimedPremiumTiers.push(tier);
    }

    const reward = await BattlePassReward.findOne({ tier, track });
    if (!reward) return res.status(404).json({ message: 'Battle pass reward tier definition not found' });

    if (reward.rewardType === 'coins') {
      const val = parseInt(reward.rewardValue);
      user.coins += val;
      user.lifetimeCoins += val;
      await Transaction.create({
        user: user._id,
        type: 'earn',
        amount: val,
        currency: 'coins',
        description: `Battle Pass Tier ${tier} Coin payout`
      });
    } else if (reward.rewardType === 'gems') {
      const val = parseInt(reward.rewardValue);
      user.gems += val;
      user.lifetimeGems += val;
      await Transaction.create({
        user: user._id,
        type: 'earn',
        amount: val,
        currency: 'gems',
        description: `Battle Pass Tier ${tier} Gem payout`
      });
    } else if (reward.rewardType === 'theme') {
      user.unlockedThemes.push(reward.rewardValue);
    } else if (reward.rewardType === 'avatar') {
      user.unlockedAvatars.push(reward.rewardValue);
    } else if (reward.rewardType === 'border') {
      user.unlockedBorders.push(reward.rewardValue);
    } else if (reward.rewardType === 'title') {
      user.unlockedTitles.push(reward.rewardValue);
    } else if (reward.rewardType === 'effect') {
      user.unlockedEffects.push(reward.rewardValue);
    }

    await user.save();
    return res.json({ message: `Successfully claimed Battle Pass reward: ${reward.rewardLabel}`, user });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

export const getTransactionsList = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });
    const list = await Transaction.find({ user: req.user.id }).sort({ createdAt: -1 });
    return res.json(list);
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};
