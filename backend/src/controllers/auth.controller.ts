import { Response } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { User, Game, Achievement, UserAchievement, FriendRequest } from '../models';
import { AuthRequest } from '../middleware/auth';

const JWT_SECRET = process.env.JWT_SECRET || 'hidden_bomb_super_secret_key_1337';

// Helper to seed achievements progress for a user
export const checkAndSeedAchievements = async (userId: string) => {
  const achievements = await Achievement.find();
  if (achievements.length === 0) {
    // Seed default achievements if they don't exist in DB at all
    const defaults = [
      { title: 'First Victory', description: 'Win your first game', key: 'first_win', conditionType: 'wins', targetValue: 1, xpReward: 100, coinsReward: 50 },
      { title: 'Sapper Expert', description: 'Win 10 games', key: 'win_10_games', conditionType: 'wins', targetValue: 10, xpReward: 500, coinsReward: 200 },
      { title: 'Relentless', description: 'Achieve a 10 game win streak', key: 'streak_10', conditionType: 'win_streak', targetValue: 10, xpReward: 1000, coinsReward: 500 },
      { title: 'Veteran Minesweeper', description: 'Play 100 total games', key: 'play_100_games', conditionType: 'games_played', targetValue: 100, xpReward: 1500, coinsReward: 800 },
      { title: 'Daredevil', description: 'Win an Extreme difficulty match', key: 'extreme_winner', conditionType: 'extreme_win', targetValue: 1, xpReward: 2000, coinsReward: 1000 }
    ];
    await Achievement.insertMany(defaults);
  }

  const allAchievements = await Achievement.find();
  for (const ach of allAchievements) {
    const userAch = await UserAchievement.findOne({ user: userId, achievement: ach._id });
    if (!userAch) {
      await UserAchievement.create({
        user: userId,
        achievement: ach._id,
        progress: 0,
        unlocked: false
      });
    }
  }
};

export const register = async (req: AuthRequest, res: Response) => {
  const { username, email, password } = req.body;
  if (!username || !email || !password) {
    return res.status(400).json({ message: 'All fields are required' });
  }

  try {
    const existingUser = await User.findOne({ $or: [{ email }, { username }] });
    if (existingUser) {
      return res.status(400).json({ message: 'Username or Email is already registered' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    // Make the first registered user an admin automatically, for testing convenience!
    const userCount = await User.countDocuments();
    const role = userCount === 0 ? 'admin' : 'user';

    const newUser = await User.create({
      username,
      email,
      password: hashedPassword,
      avatar: `https://api.dicebear.com/7.x/pixel-art/svg?seed=${username}`,
      role,
      status: 'online'
    });

    await checkAndSeedAchievements(newUser._id.toString());

    const token = jwt.sign({ id: newUser._id, role: newUser.role }, JWT_SECRET, { expiresIn: '7d' });

    return res.status(201).json({
      token,
      user: {
        id: newUser._id,
        username: newUser.username,
        email: newUser.email,
        avatar: newUser.avatar,
        coins: newUser.coins,
        xp: newUser.xp,
        level: newUser.level,
        role: newUser.role,
        wins: newUser.wins,
        losses: newUser.losses,
        totalGames: newUser.totalGames,
        currentStreak: newUser.currentStreak,
        highestStreak: newUser.highestStreak
      }
    });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

export const login = async (req: AuthRequest, res: Response) => {
  const { emailOrUsername, password } = req.body;
  if (!emailOrUsername || !password) {
    return res.status(400).json({ message: 'All credentials are required' });
  }

  try {
    const user = await User.findOne({
      $or: [
        { email: emailOrUsername.toLowerCase() },
        { username: emailOrUsername }
      ]
    });

    if (!user || !user.password) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    if (user.isBanned) {
      return res.status(403).json({ message: 'This account has been banned by an administrator.' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    user.status = 'online';
    await user.save();

    await checkAndSeedAchievements(user._id.toString());

    const token = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });

    return res.status(200).json({
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        avatar: user.avatar,
        coins: user.coins,
        xp: user.xp,
        level: user.level,
        role: user.role,
        wins: user.wins,
        losses: user.losses,
        totalGames: user.totalGames,
        currentStreak: user.currentStreak,
        highestStreak: user.highestStreak,
        unlockedSkins: user.unlockedSkins,
        unlockedThemes: user.unlockedThemes,
        unlockedAvatars: user.unlockedAvatars,
        activeSkin: user.activeSkin,
        activeTheme: user.activeTheme,
        activeAvatar: user.activeAvatar,
        activeNameColor: user.activeNameColor
      }
    });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

export const logout = async (req: AuthRequest, res: Response) => {
  try {
    if (req.user) {
      await User.findByIdAndUpdate(req.user.id, { status: 'offline' });
    }
    return res.status(200).json({ message: 'Logged out successfully' });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

export const getProfile = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });

    const user = await User.findById(req.user.id).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    await checkAndSeedAchievements(user._id.toString());

    const achievements = await UserAchievement.find({ user: user._id }).populate('achievement');
    const recentMatches = await Game.find({ player: user._id })
      .populate('player', 'username avatar')
      .populate('opponent', 'username avatar')
      .sort({ completedAt: -1 })
      .limit(10);

    return res.status(200).json({
      user,
      achievements,
      recentMatches
    });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

export const searchUsers = async (req: AuthRequest, res: Response) => {
  const query = req.query.q as string;
  try {
    if (!query) return res.json([]);
    const users = await User.find({
      username: { $regex: query, $options: 'i' },
      _id: { $ne: req.user?.id }
    }).select('username avatar status coins xp level activeNameColor');
    return res.json(users);
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

// Friends operations
export const sendFriendRequest = async (req: AuthRequest, res: Response) => {
  const { receiverId } = req.body;
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });
    if (req.user.id === receiverId) return res.status(400).json({ message: 'Cannot friend yourself' });

    const existing = await FriendRequest.findOne({
      $or: [
        { sender: req.user.id, receiver: receiverId },
        { sender: receiverId, receiver: req.user.id }
      ]
    });

    if (existing) {
      return res.status(400).json({ message: 'Friend request already exists or you are already friends.' });
    }

    await FriendRequest.create({
      sender: req.user.id,
      receiver: receiverId,
      status: 'pending'
    });

    return res.json({ message: 'Friend request sent' });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

export const getFriends = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });

    const requests = await FriendRequest.find({
      $or: [{ sender: req.user.id }, { receiver: req.user.id }],
      status: 'accepted'
    }).populate('sender receiver', 'username avatar status xp level activeNameColor');

    const friends = requests.map(reqs => {
      const isSender = (reqs.sender as any)._id.toString() === req.user?.id;
      return isSender ? reqs.receiver : reqs.sender;
    });

    const pending = await FriendRequest.find({
      receiver: req.user.id,
      status: 'pending'
    }).populate('sender', 'username avatar status xp level activeNameColor');

    return res.json({ friends, pending });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

export const respondToFriendRequest = async (req: AuthRequest, res: Response) => {
  const { requestId, status } = req.body; // 'accepted' or 'declined'
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });

    const friendReq = await FriendRequest.findById(requestId);
    if (!friendReq || friendReq.receiver.toString() !== req.user.id) {
      return res.status(404).json({ message: 'Request not found' });
    }

    if (status === 'accepted') {
      friendReq.status = 'accepted';
      await friendReq.save();
    } else {
      await FriendRequest.deleteOne({ _id: requestId });
    }

    return res.json({ message: `Request ${status}` });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

// --- Phase 2: Profile Rank Title Utility ---
export const getRankTitle = (xp: number): string => {
  if (xp < 1000) return 'Beginner';
  if (xp < 3000) return 'Explorer';
  if (xp < 5000) return 'Survivor';
  if (xp < 8000) return 'Veteran';
  if (xp < 12000) return 'Master';
  return 'Legend';
};

// --- Phase 2: Profile Update API ---
export const updateProfile = async (req: AuthRequest, res: Response) => {
  const { bio, country, favoriteGame, avatar, activeSkin, activeTheme, activeAvatar, activeBorder, activeNameColor } = req.body;
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (bio !== undefined) user.bio = bio;
    if (country !== undefined) user.country = country;
    if (favoriteGame !== undefined) user.favoriteGame = favoriteGame;
    if (avatar !== undefined) user.avatar = avatar;

    // Equip active cosmetics
    if (activeSkin && user.unlockedSkins.includes(activeSkin)) user.activeSkin = activeSkin;
    if (activeTheme && user.unlockedThemes.includes(activeTheme)) user.activeTheme = activeTheme;
    if (activeAvatar && user.unlockedAvatars.includes(activeAvatar)) user.activeAvatar = activeAvatar;
    if (activeBorder && user.unlockedBorders.includes(activeBorder)) user.activeBorder = activeBorder;
    if (activeNameColor) user.activeNameColor = activeNameColor;

    // Recalculate rank title based on total XP
    user.rankTitle = getRankTitle(user.xp);

    await user.save();
    return res.json({ message: 'Profile updated successfully', user });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

// --- Phase 2: Remove Friend API ---
export const removeFriend = async (req: AuthRequest, res: Response) => {
  const { friendId } = req.body;
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });

    await FriendRequest.deleteOne({
      $or: [
        { sender: req.user.id, receiver: friendId, status: 'accepted' },
        { sender: friendId, receiver: req.user.id, status: 'accepted' }
      ]
    });

    return res.json({ message: 'Friend removed successfully' });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};
