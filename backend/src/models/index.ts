import mongoose, { Schema, Document } from 'mongoose';

// --- User Schema ---
export interface IUser extends Document {
  username: string;
  email: string;
  password?: string;
  avatar: string;
  coins: number;
  gems: number;
  xp: number;
  level: number;
  wins: number;
  losses: number;
  totalGames: number;
  currentStreak: number;
  highestStreak: number;
  unlockedSkins: string[];
  unlockedThemes: string[];
  unlockedAvatars: string[];
  unlockedBorders: string[];
  unlockedColors: string[];
  unlockedEffects: string[];
  unlockedEmojis: string[];
  unlockedStickers: string[];
  unlockedTitles: string[];
  activeSkin: string;
  activeTheme: string;
  activeAvatar: string;
  activeBorder: string;
  activeColor: string;
  activeEffect: string;
  activeTitle: string;
  activeBanner: string;
  activeNameColor: string;
  lastDailyReward?: Date;
  lastLuckySpin?: Date;
  status: 'online' | 'offline';
  role: 'user' | 'admin';
  isBanned: boolean;
  bio: string;
  country: string;
  favoriteGame: string;
  rankTitle: string;
  lastSeen: Date;
  consecutiveLogins: number;
  lifetimeCoins: number;
  lifetimeGems: number;
  totalCoinsSpent: number;
  totalGemsSpent: number;
  bpXp: number;
  bpLevel: number;
  hasPremiumPass: boolean;
  claimedFreeTiers: number[];
  claimedPremiumTiers: number[];
  casualMmr: number;
  rankedMmr: number;
  placementGamesPlayed: number;
  rankTier: string;
  refreshTokens?: string[];
  loginHistory?: { ip: string; userAgent: string; timestamp: Date }[];
  deviceSessions?: { sessionId: string; deviceName: string; ip: string; lastActive: Date }[];
  createdAt: Date;
}

const UserSchema = new Schema<IUser>({
  username: { type: String, required: true, unique: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  avatar: { type: String, default: 'default_avatar.png' },
  coins: { type: Number, default: 500 },
  gems: { type: Number, default: 50 },
  xp: { type: Number, default: 0 },
  level: { type: Number, default: 1 },
  wins: { type: Number, default: 0 },
  losses: { type: Number, default: 0 },
  totalGames: { type: Number, default: 0 },
  currentStreak: { type: Number, default: 0 },
  highestStreak: { type: Number, default: 0 },
  unlockedSkins: { type: [String], default: ['default'] },
  unlockedThemes: { type: [String], default: ['default'] },
  unlockedAvatars: { type: [String], default: ['default'] },
  unlockedBorders: { type: [String], default: ['default'] },
  unlockedColors: { type: [String], default: [] },
  unlockedEffects: { type: [String], default: [] },
  unlockedEmojis: { type: [String], default: [] },
  unlockedStickers: { type: [String], default: [] },
  unlockedTitles: { type: [String], default: ['Bomb Rookie'] },
  activeSkin: { type: String, default: 'default' },
  activeTheme: { type: String, default: 'default' },
  activeAvatar: { type: String, default: 'default' },
  activeBorder: { type: String, default: 'default' },
  activeColor: { type: String, default: '#3b82f6' },
  activeEffect: { type: String, default: 'default' },
  activeTitle: { type: String, default: 'Bomb Rookie' },
  activeBanner: { type: String, default: 'default_banner.png' },
  activeNameColor: { type: String, default: '#3b82f6' }, // default blue-500
  lastDailyReward: { type: Date },
  lastLuckySpin: { type: Date },
  status: { type: String, enum: ['online', 'offline'], default: 'offline' },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  isBanned: { type: Boolean, default: false },
  bio: { type: String, default: '' },
  country: { type: String, default: '' },
  favoriteGame: { type: String, default: 'Hidden Bomb' },
  rankTitle: { type: String, default: 'Beginner' },
  lastSeen: { type: Date, default: Date.now },
  consecutiveLogins: { type: Number, default: 0 },
  lifetimeCoins: { type: Number, default: 500 },
  lifetimeGems: { type: Number, default: 50 },
  totalCoinsSpent: { type: Number, default: 0 },
  totalGemsSpent: { type: Number, default: 0 },
  bpXp: { type: Number, default: 0 },
  bpLevel: { type: Number, default: 1 },
  hasPremiumPass: { type: Boolean, default: false },
  claimedFreeTiers: { type: [Number], default: [] },
  claimedPremiumTiers: { type: [Number], default: [] },
  casualMmr: { type: Number, default: 1200 },
  rankedMmr: { type: Number, default: 1200 },
  placementGamesPlayed: { type: Number, default: 0 },
  rankTier: { type: String, default: 'Unranked' },
  refreshTokens: { type: [String], default: [] },
  loginHistory: [{
    ip: { type: String, required: true },
    userAgent: { type: String, required: true },
    timestamp: { type: Date, default: Date.now }
  }],
  deviceSessions: [{
    sessionId: { type: String, required: true },
    deviceName: { type: String, required: true },
    ip: { type: String, required: true },
    lastActive: { type: Date, default: Date.now }
  }]
}, { timestamps: true });

export const User = mongoose.model<IUser>('User', UserSchema);

// --- Game Schema ---
export interface IGame extends Document {
  player: mongoose.Types.ObjectId;
  opponent?: mongoose.Types.ObjectId;
  mode: 'easy' | 'medium' | 'hard' | 'extreme';
  type: 'single' | 'multi';
  result: 'win' | 'loss' | 'draw' | 'active';
  score: number;
  coinsEarned: number;
  xpEarned: number;
  boardSize: number;
  bombsCount: number;
  movesCount: number;
  gameType: string;
  duration: number;
  grid?: any;
  bombPositions?: any;
  safeTiles?: number;
  openedTiles?: any;
  completedAt: Date;
}

const GameSchema = new Schema<IGame>({
  player: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  opponent: { type: Schema.Types.ObjectId, ref: 'User' },
  mode: { type: String, enum: ['easy', 'medium', 'hard', 'extreme'], required: true },
  type: { type: String, enum: ['single', 'multi'], required: true },
  result: { type: String, enum: ['win', 'loss', 'draw', 'active'], required: true },
  score: { type: Number, default: 0 },
  coinsEarned: { type: Number, default: 0 },
  xpEarned: { type: Number, default: 0 },
  boardSize: { type: Number, required: true },
  bombsCount: { type: Number, required: true },
  movesCount: { type: Number, default: 0 },
  gameType: { type: String, default: 'hidden-bomb' },
  duration: { type: Number, default: 0 },
  grid: { type: Schema.Types.Mixed },
  bombPositions: { type: Schema.Types.Mixed },
  safeTiles: { type: Number },
  openedTiles: { type: Schema.Types.Mixed, default: [] },
  completedAt: { type: Date, default: Date.now }
});

export const Game = mongoose.model<IGame>('Game', GameSchema);

// --- Achievement Schema ---
export interface IAchievement extends Document {
  title: string;
  description: string;
  key: string; // unique key, e.g. 'win_10_games', 'extreme_winner'
  conditionType: 'wins' | 'games_played' | 'win_streak' | 'extreme_win';
  targetValue: number;
  xpReward: number;
  coinsReward: number;
}

const AchievementSchema = new Schema<IAchievement>({
  title: { type: String, required: true },
  description: { type: String, required: true },
  key: { type: String, required: true, unique: true },
  conditionType: { type: String, enum: ['wins', 'games_played', 'win_streak', 'extreme_win'], required: true },
  targetValue: { type: Number, required: true },
  xpReward: { type: Number, default: 100 },
  coinsReward: { type: Number, default: 50 }
});

export const Achievement = mongoose.model<IAchievement>('Achievement', AchievementSchema);

// --- UserAchievement Schema (tracks progress) ---
export interface IUserAchievement extends Document {
  user: mongoose.Types.ObjectId;
  achievement: mongoose.Types.ObjectId;
  progress: number;
  unlocked: boolean;
  unlockedAt?: Date;
}

const UserAchievementSchema = new Schema<IUserAchievement>({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  achievement: { type: Schema.Types.ObjectId, ref: 'Achievement', required: true },
  progress: { type: Number, default: 0 },
  unlocked: { type: Boolean, default: false },
  unlockedAt: { type: Date }
});

export const UserAchievement = mongoose.model<IUserAchievement>('UserAchievement', UserAchievementSchema);

// --- Transaction Schema ---
export interface ITransaction extends Document {
  user: mongoose.Types.ObjectId;
  type: 'earn' | 'spend';
  amount: number;
  currency: 'coins' | 'gems';
  description: string;
  createdAt: Date;
}

const TransactionSchema = new Schema<ITransaction>({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['earn', 'spend'], required: true },
  amount: { type: Number, required: true },
  currency: { type: String, enum: ['coins', 'gems'], default: 'coins' },
  description: { type: String, required: true }
}, { timestamps: true });

export const Transaction = mongoose.model<ITransaction>('Transaction', TransactionSchema);

// --- FriendRequest Schema ---
export interface IFriendRequest extends Document {
  sender: mongoose.Types.ObjectId;
  receiver: mongoose.Types.ObjectId;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: Date;
}

const FriendRequestSchema = new Schema<IFriendRequest>({
  sender: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  receiver: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  status: { type: String, enum: ['pending', 'accepted', 'declined'], default: 'pending' }
}, { timestamps: true });

export const FriendRequest = mongoose.model<IFriendRequest>('FriendRequest', FriendRequestSchema);

// --- Notification Schema ---
export interface INotification extends Document {
  user: mongoose.Types.ObjectId;
  type: 'friend_request' | 'match_invite' | 'achievement' | 'reward' | 'rank_up' | 'match_result';
  title: string;
  message: string;
  read: boolean;
  createdAt: Date;
}

const NotificationSchema = new Schema<INotification>({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['friend_request', 'match_invite', 'achievement', 'reward', 'rank_up', 'match_result'], required: true },
  title: { type: String, required: true },
  message: { type: String, required: true },
  read: { type: Boolean, default: false }
}, { timestamps: true });

export const Notification = mongoose.model<INotification>('Notification', NotificationSchema);

// --- Message Schema ---
export interface IMessage extends Document {
  sender: mongoose.Types.ObjectId;
  receiver?: mongoose.Types.ObjectId;
  room?: string; // e.g. 'global' or room code
  text: string;
  createdAt: Date;
}

const MessageSchema = new Schema<IMessage>({
  sender: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  receiver: { type: Schema.Types.ObjectId, ref: 'User' },
  room: { type: String, default: 'global' },
  text: { type: String, required: true }
}, { timestamps: true });

export const Message = mongoose.model<IMessage>('Message', MessageSchema);

// --- ShopItem Schema ---
export interface IShopItem extends Document {
  itemId: string;
  name: string;
  description: string;
  category: 'themes' | 'tiles' | 'bombs' | 'avatars' | 'name_colors' | 'borders' | 'effects' | 'emojis' | 'stickers';
  cost: number;
  currency: 'coins' | 'gems';
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  previewUrl: string;
  unlockRequirement: string;
}

const ShopItemSchema = new Schema<IShopItem>({
  itemId: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  description: { type: String, default: '' },
  category: { type: String, required: true, enum: ['themes', 'tiles', 'bombs', 'avatars', 'name_colors', 'borders', 'effects', 'emojis', 'stickers'] },
  cost: { type: Number, required: true },
  currency: { type: String, required: true, enum: ['coins', 'gems'] },
  rarity: { type: String, required: true, enum: ['common', 'rare', 'epic', 'legendary'], default: 'common' },
  previewUrl: { type: String, default: '' },
  unlockRequirement: { type: String, default: 'None' }
});

export const ShopItem = mongoose.model<IShopItem>('ShopItem', ShopItemSchema);

// --- Challenge Schema ---
export interface IChallenge extends Document {
  title: string;
  description: string;
  type: 'daily' | 'weekly';
  targetType: 'win_games' | 'play_games' | 'duration' | 'xp_earned' | 'collect_coins' | 'no_mistakes';
  targetValue: number;
  coinsReward: number;
  gemsReward: number;
  xpReward: number;
}

const ChallengeSchema = new Schema<IChallenge>({
  title: { type: String, required: true },
  description: { type: String, required: true },
  type: { type: String, enum: ['daily', 'weekly'], required: true },
  targetType: { type: String, required: true, enum: ['win_games', 'play_games', 'duration', 'xp_earned', 'collect_coins', 'no_mistakes'] },
  targetValue: { type: Number, required: true },
  coinsReward: { type: Number, default: 0 },
  gemsReward: { type: Number, default: 0 },
  xpReward: { type: Number, default: 0 }
});

export const Challenge = mongoose.model<IChallenge>('Challenge', ChallengeSchema);

// --- PlayerChallenge Schema ---
export interface IPlayerChallenge extends Document {
  user: mongoose.Types.ObjectId;
  challenge: mongoose.Types.ObjectId;
  progress: number;
  completed: boolean;
  claimed: boolean;
  expiresAt: Date;
}

const PlayerChallengeSchema = new Schema<IPlayerChallenge>({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  challenge: { type: Schema.Types.ObjectId, ref: 'Challenge', required: true },
  progress: { type: Number, default: 0 },
  completed: { type: Boolean, default: false },
  claimed: { type: Boolean, default: false },
  expiresAt: { type: Date, required: true }
});

export const PlayerChallenge = mongoose.model<IPlayerChallenge>('PlayerChallenge', PlayerChallengeSchema);

// --- BattlePassReward Schema ---
export interface IBattlePassReward extends Document {
  tier: number;
  track: 'free' | 'premium';
  rewardType: 'coins' | 'gems' | 'avatar' | 'theme' | 'title' | 'border' | 'effect';
  rewardValue: string;
  rewardLabel: string;
}

const BattlePassRewardSchema = new Schema<IBattlePassReward>({
  tier: { type: Number, required: true },
  track: { type: String, enum: ['free', 'premium'], required: true },
  rewardType: { type: String, enum: ['coins', 'gems', 'avatar', 'theme', 'title', 'border', 'effect'], required: true },
  rewardValue: { type: String, required: true },
  rewardLabel: { type: String, required: true }
});

export const BattlePassReward = mongoose.model<IBattlePassReward>('BattlePassReward', BattlePassRewardSchema);

// --- Season Schema ---
export interface ISeason extends Document {
  name: string;
  isActive: boolean;
  startDate: Date;
  endDate: Date;
}

const SeasonSchema = new Schema<ISeason>({
  name: { type: String, required: true },
  isActive: { type: Boolean, default: true },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true }
});

export const Season = mongoose.model<ISeason>('Season', SeasonSchema);

// --- Replay Schema ---
export interface IReplay extends Document {
  gameId: string;
  gameType: string;
  player: mongoose.Types.ObjectId;
  opponent?: mongoose.Types.ObjectId;
  result: 'win' | 'loss' | 'draw';
  moves: { actionType: 'click' | 'flag'; row: number; col: number; timestamp: number; turnIndex: number }[];
  board: any;
  completedAt: Date;
}

const ReplaySchema = new Schema<IReplay>({
  gameId: { type: String, required: true, unique: true },
  gameType: { type: String, default: 'hidden-bomb' },
  player: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  opponent: { type: Schema.Types.ObjectId, ref: 'User' },
  result: { type: String, enum: ['win', 'loss', 'draw'], required: true },
  moves: { type: Schema.Types.Mixed, default: [] },
  board: { type: Schema.Types.Mixed },
  completedAt: { type: Date, default: Date.now }
});

export const Replay = mongoose.model<IReplay>('Replay', ReplaySchema);

// --- Tournament Schema ---
export interface ITournament extends Document {
  name: string;
  type: 'single_elimination' | 'double_elimination' | 'round_robin';
  status: 'waiting' | 'active' | 'completed';
  participants: mongoose.Types.ObjectId[];
  brackets: {
    round: number;
    matchId: string;
    player1?: mongoose.Types.ObjectId;
    player2?: mongoose.Types.ObjectId;
    winner?: mongoose.Types.ObjectId;
    score1?: number;
    score2?: number;
    status: 'scheduled' | 'playing' | 'completed';
  }[];
  rewards: { coins: number; gems: number; title?: string };
  winner?: mongoose.Types.ObjectId;
  createdAt: Date;
}

const TournamentSchema = new Schema<ITournament>({
  name: { type: String, required: true },
  type: { type: String, enum: ['single_elimination', 'double_elimination', 'round_robin'], default: 'single_elimination' },
  status: { type: String, enum: ['waiting', 'active', 'completed'], default: 'waiting' },
  participants: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  brackets: [{
    round: { type: Number, required: true },
    matchId: { type: String, required: true },
    player1: { type: Schema.Types.ObjectId, ref: 'User' },
    player2: { type: Schema.Types.ObjectId, ref: 'User' },
    winner: { type: Schema.Types.ObjectId, ref: 'User' },
    score1: { type: Number, default: 0 },
    score2: { type: Number, default: 0 },
    status: { type: String, enum: ['scheduled', 'playing', 'completed'], default: 'scheduled' }
  }],
  rewards: {
    coins: { type: Number, default: 1000 },
    gems: { type: Number, default: 50 },
    title: { type: String, default: 'Tournament Master' }
  },
  winner: { type: Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

export const Tournament = mongoose.model<ITournament>('Tournament', TournamentSchema);

// --- Party Schema ---
export interface IParty extends Document {
  partyCode: string;
  leader: mongoose.Types.ObjectId;
  members: { userId: mongoose.Types.ObjectId; username: string; ready: boolean }[];
  chat: { username: string; text: string; timestamp: Date }[];
  activeQueue?: 'casual' | 'ranked';
}

const PartySchema = new Schema<IParty>({
  partyCode: { type: String, required: true, unique: true },
  leader: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  members: [{
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    username: { type: String, required: true },
    ready: { type: Boolean, default: false }
  }],
  chat: [{
    username: { type: String, required: true },
    text: { type: String, required: true },
    timestamp: { type: Date, default: Date.now }
  }],
  activeQueue: { type: String, enum: ['casual', 'ranked'] }
}, { timestamps: true });

export const Party = mongoose.model<IParty>('Party', PartySchema);

// --- CheatLog Schema ---
export interface ICheatLog extends Document {
  user: mongoose.Types.ObjectId;
  gameId?: string;
  reason: string;
  severity: 'low' | 'medium' | 'high';
  details: string;
  timestamp: Date;
}

const CheatLogSchema = new Schema<ICheatLog>({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  gameId: { type: String },
  reason: { type: String, required: true },
  severity: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
  details: { type: String, default: '' },
  timestamp: { type: Date, default: Date.now }
});

export const CheatLog = mongoose.model<ICheatLog>('CheatLog', CheatLogSchema);

// --- SeasonalRank Schema ---
export interface ISeasonalRank extends Document {
  seasonName: string;
  user: mongoose.Types.ObjectId;
  mmr: number;
  rankTier: string;
  wins: number;
  losses: number;
}

const SeasonalRankSchema = new Schema<ISeasonalRank>({
  seasonName: { type: String, required: true },
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  mmr: { type: Number, required: true },
  rankTier: { type: String, required: true },
  wins: { type: Number, default: 0 },
  losses: { type: Number, default: 0 }
});

export const SeasonalRank = mongoose.model<ISeasonalRank>('SeasonalRank', SeasonalRankSchema);

// --- GameCatalog Schema ---
export interface IGameCatalog extends Document {
  gameId: string;
  name: string;
  slug: string;
  description: string;
  thumbnail: string;
  banner: string;
  category: string;
  difficulty: 'easy' | 'medium' | 'hard' | 'extreme';
  status: 'active' | 'disabled';
  supportedModes: string[];
  releaseVersion: string;
  estimatedDuration: number;
  playerCount: string;
}

const GameCatalogSchema = new Schema<IGameCatalog>({
  gameId: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  slug: { type: String, required: true, unique: true },
  description: { type: String, required: true },
  thumbnail: { type: String, required: true },
  banner: { type: String, required: true },
  category: { type: String, required: true },
  difficulty: { type: String, enum: ['easy', 'medium', 'hard', 'extreme'], default: 'medium' },
  status: { type: String, enum: ['active', 'disabled'], default: 'active' },
  supportedModes: { type: [String], default: ['single'] },
  releaseVersion: { type: String, default: '1.0.0' },
  estimatedDuration: { type: Number, default: 5 },
  playerCount: { type: String, default: '1 Player' }
}, { timestamps: true });

export const GameCatalog = mongoose.model<IGameCatalog>('GameCatalog', GameCatalogSchema);

// --- PlayerGameStats Schema ---
export interface IPlayerGameStats extends Document {
  user: mongoose.Types.ObjectId;
  gameId: string;
  wins: number;
  losses: number;
  draws: number;
  totalGames: number;
  mmr: number;
  highestScore: number;
  totalDuration: number;
}

const PlayerGameStatsSchema = new Schema<IPlayerGameStats>({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  gameId: { type: String, required: true },
  wins: { type: Number, default: 0 },
  losses: { type: Number, default: 0 },
  draws: { type: Number, default: 0 },
  totalGames: { type: Number, default: 0 },
  mmr: { type: Number, default: 1200 },
  highestScore: { type: Number, default: 0 },
  totalDuration: { type: Number, default: 0 }
}, { timestamps: true });

export const PlayerGameStats = mongoose.model<IPlayerGameStats>('PlayerGameStats', PlayerGameStatsSchema);

// --- GameSetting Schema ---
export interface IGameSetting extends Document {
  user: mongoose.Types.ObjectId;
  gameId: string;
  difficulty: 'easy' | 'medium' | 'hard' | 'extreme';
  sound: boolean;
  music: boolean;
  controls: string;
  graphics: 'low' | 'medium' | 'high';
  accessibility: boolean;
}

const GameSettingSchema = new Schema<IGameSetting>({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  gameId: { type: String, required: true },
  difficulty: { type: String, enum: ['easy', 'medium', 'hard', 'extreme'], default: 'medium' },
  sound: { type: Boolean, default: true },
  music: { type: Boolean, default: true },
  controls: { type: String, default: '{}' },
  graphics: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
  accessibility: { type: Boolean, default: false }
}, { timestamps: true });

export const GameSetting = mongoose.model<IGameSetting>('GameSetting', GameSettingSchema);

// --- GameSession Schema ---
export interface IGameSession extends Document {
  user: mongoose.Types.ObjectId;
  gameId: string;
  status: 'active' | 'completed';
  startTime: Date;
  endTime?: Date;
  details?: string;
}

const GameSessionSchema = new Schema<IGameSession>({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  gameId: { type: String, required: true },
  status: { type: String, enum: ['active', 'completed'], default: 'active' },
  startTime: { type: Date, default: Date.now },
  endTime: { type: Date },
  details: { type: String, default: '' }
}, { timestamps: true });

export const GameSession = mongoose.model<IGameSession>('GameSession', GameSessionSchema);

// --- AuditLog Schema ---
export interface IAuditLog extends Document {
  user?: mongoose.Types.ObjectId;
  action: string;
  ip: string;
  details?: string;
  createdAt: Date;
}

const AuditLogSchema = new Schema<IAuditLog>({
  user: { type: Schema.Types.ObjectId, ref: 'User' },
  action: { type: String, required: true },
  ip: { type: String, required: true },
  details: { type: String, default: '' }
}, { timestamps: true });

export const AuditLog = mongoose.model<IAuditLog>('AuditLog', AuditLogSchema);

// --- Admin Schema ---
export interface IAdmin extends Document {
  name: string;
  email: string;
  password?: string;
  role: string;
  activeSessions: string[];
  lastSeen: Date;
}
const AdminSchema = new Schema<IAdmin>({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, default: 'Moderator' },
  activeSessions: { type: [String], default: [] },
  lastSeen: { type: Date, default: Date.now }
}, { timestamps: true });
export const Admin = mongoose.model<IAdmin>('Admin', AdminSchema);

// --- Role Schema ---
export interface IRole extends Document {
  name: string;
  permissions: string[];
}
const RoleSchema = new Schema<IRole>({
  name: { type: String, required: true, unique: true },
  permissions: { type: [String], default: [] }
}, { timestamps: true });
export const Role = mongoose.model<IRole>('Role', RoleSchema);

// --- PlatformGame Schema ---
export interface IPlatformGame extends Document {
  name: string;
  slug: string;
  description: string;
  category: string;
  icon: string;
  banner: string;
  route: string;
  thumbnail: string;
  difficulty: string;
  multiplayerSupport: boolean;
  aiSupport: boolean;
  coinsReward: number;
  xpReward: number;
  status: 'active' | 'hidden' | 'disabled' | 'maintenance';
}
const PlatformGameSchema = new Schema<IPlatformGame>({
  name: { type: String, required: true },
  slug: { type: String, required: true, unique: true },
  description: { type: String, default: '' },
  category: { type: String, required: true },
  icon: { type: String, default: 'default_icon.png' },
  banner: { type: String, default: 'default_banner.png' },
  route: { type: String, required: true },
  thumbnail: { type: String, default: 'default_thumbnail.png' },
  difficulty: { type: String, default: 'medium' },
  multiplayerSupport: { type: Boolean, default: false },
  aiSupport: { type: Boolean, default: false },
  coinsReward: { type: Number, default: 50 },
  xpReward: { type: Number, default: 80 },
  status: { type: String, enum: ['active', 'hidden', 'disabled', 'maintenance'], default: 'active' }
}, { timestamps: true });
export const PlatformGame = mongoose.model<IPlatformGame>('PlatformGame', PlatformGameSchema);
// Duplicate Transaction schema removed to reuse original from Phase 3

// --- Report Schema ---
export interface IReport extends Document {
  reporter: mongoose.Types.ObjectId;
  accused?: mongoose.Types.ObjectId;
  category: 'cheating' | 'abuse' | 'bug' | 'harassment';
  description: string;
  status: 'pending' | 'resolved' | 'dismissed';
  resolution?: string;
}
const ReportSchema = new Schema<IReport>({
  reporter: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  accused: { type: Schema.Types.ObjectId, ref: 'User' },
  category: { type: String, enum: ['cheating', 'abuse', 'bug', 'harassment'], required: true },
  description: { type: String, required: true },
  status: { type: String, enum: ['pending', 'resolved', 'dismissed'], default: 'pending' },
  resolution: { type: String, default: '' }
}, { timestamps: true });
export const Report = mongoose.model<IReport>('Report', ReportSchema);

// --- Announcement Schema ---
export interface IAnnouncement extends Document {
  title: string;
  content: string;
  type: 'banner' | 'news' | 'event' | 'maintenance';
  isActive: boolean;
}
const AnnouncementSchema = new Schema<IAnnouncement>({
  title: { type: String, required: true },
  content: { type: String, required: true },
  type: { type: String, enum: ['banner', 'news', 'event', 'maintenance'], required: true },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });
export const Announcement = mongoose.model<IAnnouncement>('Announcement', AnnouncementSchema);

// --- PlatformSetting Schema ---
export interface IPlatformSetting extends Document {
  key: string;
  value: string;
}
const PlatformSettingSchema = new Schema<IPlatformSetting>({
  key: { type: String, required: true, unique: true },
  value: { type: String, required: true }
}, { timestamps: true });
export const PlatformSetting = mongoose.model<IPlatformSetting>('PlatformSetting', PlatformSettingSchema);
