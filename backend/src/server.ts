import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import winston from 'winston';
import dotenv from 'dotenv';
import { connectDB } from './config/db';
import { authenticateToken, requireAdmin } from './middleware/auth';
import * as authController from './controllers/auth.controller';
import * as gameController from './controllers/game.controller';
import * as adminController from './controllers/admin.controller';
import * as notificationController from './controllers/notification.controller';
import * as economyController from './controllers/economy.controller';
import * as statsController from './controllers/stats.controller';
import * as replayController from './controllers/replay.controller';
import * as tournamentController from './controllers/tournament.controller';
import * as platformController from './controllers/platform.controller';
import * as adminPortalController from './controllers/admin.portal.controller';
import { authenticateAdmin, requireRole } from './middleware/admin.auth';
import { setupGameSocket } from './socket/game.socket';

dotenv.config();

const app = express();
const server = http.createServer(app);

// Winston logger setup
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console({ format: winston.format.simple() })
  ],
});

// Middlewares
app.use(helmet());
app.use(cors({
  origin: '*', // For local testing proxy, allow all origins
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());

// Global Rate Limiting (100 requests per 1 minute per IP)
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 150,
  message: { message: 'Too many requests from this IP, please try again after a minute.' },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api', apiLimiter);

// --- ROUTES ---

// 1. Authentication APIs
app.post('/api/auth/register', authController.register);
app.post('/auth/register', authController.register);
app.post('/api/auth/login', authController.login);
app.post('/auth/login', authController.login);
app.post('/api/auth/logout', authenticateToken, authController.logout);
app.get('/api/auth/profile', authenticateToken, authController.getProfile);
app.get('/auth/profile', authenticateToken, authController.getProfile);
app.put('/api/auth/profile/update', authenticateToken, authController.updateProfile);
app.put('/auth/profile/update', authenticateToken, authController.updateProfile);
app.get('/api/auth/search', authenticateToken, authController.searchUsers);
app.get('/api/auth/friends', authenticateToken, authController.getFriends);
app.post('/api/auth/friend-request', authenticateToken, authController.sendFriendRequest);
app.post('/api/auth/friend-request/respond', authenticateToken, authController.respondToFriendRequest);
app.post('/api/auth/friends/remove', authenticateToken, authController.removeFriend);
app.post('/auth/friends/remove', authenticateToken, authController.removeFriend);

// Notification Center APIs
app.get('/api/notifications', authenticateToken, notificationController.getNotifications);
app.get('/notifications', authenticateToken, notificationController.getNotifications);
app.put('/api/notifications/:id/read', authenticateToken, notificationController.markNotificationRead);
app.put('/notifications/:id/read', authenticateToken, notificationController.markNotificationRead);
app.delete('/api/notifications', authenticateToken, notificationController.clearNotifications);
app.delete('/notifications', authenticateToken, notificationController.clearNotifications);

// 2. Gameplay & Economy APIs
app.post('/api/game/complete', authenticateToken, economyController.processGameRewards);
app.post('/api/game/start', authenticateToken, gameController.startGame);
app.post('/game/start', authenticateToken, gameController.startGame);
app.post('/api/game/finish', authenticateToken, gameController.finishGame);
app.post('/game/finish', authenticateToken, gameController.finishGame);
app.get('/api/game/history', authenticateToken, gameController.getGameHistory);
app.get('/game/history', authenticateToken, gameController.getGameHistory);
app.get('/api/leaderboard', authenticateToken, gameController.getLeaderboardsRaw);
app.get('/leaderboard', authenticateToken, gameController.getLeaderboardsRaw);
app.get('/api/game/daily-checkin', authenticateToken, gameController.getDailyCheckinStatus);
app.post('/api/game/daily-checkin', authenticateToken, gameController.claimDailyCheckin);
app.get('/api/game/lucky-spin', authenticateToken, gameController.getLuckySpinStatus);
app.post('/api/game/lucky-spin', authenticateToken, gameController.triggerLuckySpin);
app.get('/api/game/shop', authenticateToken, gameController.getShopItems);
app.post('/api/game/shop/purchase', authenticateToken, gameController.purchaseShopItem);
app.post('/api/game/cosmetics/active', authenticateToken, gameController.updateActiveCosmetics);
app.get('/api/game/leaderboards', authenticateToken, gameController.getLeaderboards);

// Phase 3 Shop & Inventory
app.get('/api/shop/items', authenticateToken, economyController.getShopItemsList);
app.post('/api/shop/purchase', authenticateToken, economyController.purchaseShopItem);
app.get('/api/inventory', authenticateToken, economyController.getUserInventory);
app.post('/api/inventory/equip', authenticateToken, economyController.equipCosmetic);
app.put('/api/cosmetics/equip-bulk', authenticateToken, economyController.equipCosmeticsBulk);
app.get('/api/economy/transactions', authenticateToken, economyController.getTransactionsList);

// Phase 3 Challenges & Battle Pass
app.get('/api/challenges', authenticateToken, economyController.getActiveChallenges);
app.post('/api/challenges/claim', authenticateToken, economyController.claimChallengeReward);
app.get('/api/battlepass', authenticateToken, economyController.getBattlePassInfo);
app.post('/api/battlepass/purchase-premium', authenticateToken, economyController.purchasePremiumBattlePass);
app.post('/api/battlepass/claim', authenticateToken, economyController.claimBattlePassReward);

// Phase 5 Platform Routes
app.get('/api/games/hub', authenticateToken, platformController.getGameHub);
app.get('/api/games/catalog', authenticateToken, platformController.getGameCatalog);
app.post('/api/games/session/start', authenticateToken, platformController.startGameSession);
app.post('/api/games/session/finish', authenticateToken, platformController.finishGameSession);
app.get('/api/games/:gameId/settings', authenticateToken, platformController.getGameSettings);
app.post('/api/games/:gameId/settings', authenticateToken, platformController.updateGameSettings);
app.get('/api/games/discover', authenticateToken, platformController.getDiscoverData);

// Phase 4 Stats & Replays
app.get('/api/stats/player', authenticateToken, statsController.getPlayerStats);
app.get('/api/replays/list', authenticateToken, replayController.getReplaysList);
app.get('/api/replays/:replayId', authenticateToken, replayController.getReplayDetails);

// Phase 4 Tournaments
app.get('/api/tournaments', authenticateToken, tournamentController.getTournaments);
app.post('/api/tournaments/:id/register', authenticateToken, tournamentController.registerTournament);

// 3. Admin Panel APIs
app.get('/api/admin/metrics', authenticateToken, requireAdmin, adminController.getMetrics);
app.get('/api/admin/users', authenticateToken, requireAdmin, adminController.getAllUsers);
app.post('/api/admin/users/ban', authenticateToken, requireAdmin, adminController.toggleBanUser);
app.post('/api/admin/users/reset', authenticateToken, requireAdmin, adminController.resetUserScore);
app.post('/api/admin/users/coins', authenticateToken, requireAdmin, adminController.editUserCoins);

// Phase 3 Admin Panel Additions
app.post('/api/admin/shop/items', authenticateToken, requireAdmin, adminController.createShopItem);
app.put('/api/admin/shop/items/:itemId', authenticateToken, requireAdmin, adminController.updateShopItem);
app.delete('/api/admin/shop/items/:itemId', authenticateToken, requireAdmin, adminController.deleteShopItem);
app.post('/api/admin/challenges', authenticateToken, requireAdmin, adminController.createChallenge);
app.delete('/api/admin/challenges/:id', authenticateToken, requireAdmin, adminController.deleteChallenge);
app.post('/api/admin/battlepass/rewards', authenticateToken, requireAdmin, adminController.createBattlePassReward);
app.delete('/api/admin/battlepass/rewards/:id', authenticateToken, requireAdmin, adminController.deleteBattlePassReward);
app.post('/api/admin/seed', authenticateToken, requireAdmin, adminController.seedDatabase);

// --- Phase 7 Super Admin Portal Routes ---
app.post('/api/admin/portal/login', adminPortalController.adminLogin);
app.post('/api/admin/portal/logout', authenticateAdmin, adminPortalController.adminLogout);
app.get('/api/admin/portal/stats', authenticateAdmin, adminPortalController.getDashboardStats);
app.get('/api/admin/portal/users', authenticateAdmin, adminPortalController.getUsersList);
app.put('/api/admin/portal/users/:userId', authenticateAdmin, adminPortalController.updateUserProfile);
app.get('/api/admin/portal/games', authenticateAdmin, adminPortalController.getPlatformGames);
app.post('/api/admin/portal/games/create', authenticateAdmin, adminPortalController.createPlatformGame);
app.put('/api/admin/portal/games/:gameId', authenticateAdmin, adminPortalController.updatePlatformGame);
app.get('/api/admin/portal/reports', authenticateAdmin, adminPortalController.getReportsList);
app.put('/api/admin/portal/reports/:reportId/resolve', authenticateAdmin, adminPortalController.resolveReport);

// API Docs Specs endpoint
app.get('/api-docs', (req, res) => {
  try {
    res.json(require('./swagger.json'));
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

// Health Check
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'healthy', timestamp: new Date() });
});

// Setup Socket.io
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});
setupGameSocket(io);

// Server Listen & DB Connection
const PORT = process.env.PORT || 5000;
server.listen(PORT, async () => {
  logger.info(`Server running on port ${PORT}`);
  await connectDB();

  // Run database auto-seeding routine
  try {
    const { seedDatabase } = require('./controllers/admin.controller');
    await seedDatabase({} as any, { json: (m: any) => logger.info(`Auto-Seed: ${m.message}`), status: (code: any) => ({ json: (err: any) => logger.error(`Auto-Seed Error: ${err.message}`) }) } as any);
  } catch (err: any) {
    logger.error(`Database seeding failed: ${err.message}`);
  }
});
