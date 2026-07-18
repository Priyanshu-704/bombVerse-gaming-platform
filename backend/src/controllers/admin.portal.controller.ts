import { Response } from 'express';
import { AdminRequest } from '../middleware/admin.auth';
import { Admin, User, PlatformGame, Transaction, Report, GameSession, AuditLog } from '../models';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

// 1. Admin Auth Actions
export const adminLogin = async (req: AdminRequest, res: Response) => {
  const { email, password } = req.body;
  try {
    const admin = await Admin.findOne({ email });
    if (!admin) return res.status(401).json({ message: 'Invalid administrative email credentials.' });

    const match = await bcrypt.compare(password, admin.password || '');
    if (!match) return res.status(401).json({ message: 'Incorrect password.' });

    // Issue separate JWT token for Admins
    const token = jwt.sign(
      { id: admin._id, email: admin.email, role: admin.role },
      process.env.JWT_SECRET || 'secret',
      { expiresIn: '12h' }
    );

    admin.activeSessions.push(token);
    admin.lastSeen = new Date();
    await admin.save();

    // Log admin action to audits
    await AuditLog.create({
      action: 'ADMIN_LOGIN',
      ip: req.ip || '127.0.0.1',
      details: `Admin logged in: ${admin.email}`
    });

    res.status(200).json({ token, role: admin.role, name: admin.name });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

export const adminLogout = async (req: AdminRequest, res: Response) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  try {
    if (token && req.admin) {
      req.admin.activeSessions = req.admin.activeSessions.filter((s: string) => s !== token);
      await req.admin.save();
    }
    res.status(200).json({ message: 'Admin logged out successfully.' });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// 2. Metrics & Dashboard Statistics
export const getDashboardStats = async (req: AdminRequest, res: Response) => {
  try {
    const totalUsers = await User.countDocuments();
    const activeGames = await PlatformGame.countDocuments({ status: 'active' });
    const maintenanceGames = await PlatformGame.countDocuments({ status: 'maintenance' });
    const totalSessions = await GameSession.countDocuments();
    
    // Aggregation for coins generated
    const coinStats = await Transaction.aggregate([
      { $match: { type: 'coins' } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);
    const totalCoins = coinStats[0]?.total || 0;

    const recentUsers = await User.find().sort({ createdAt: -1 }).limit(5);

    res.status(200).json({
      totalUsers,
      activeGames,
      maintenanceGames,
      totalSessions,
      totalCoins,
      recentUsers
    });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// 3. User Controls
export const getUsersList = async (req: AdminRequest, res: Response) => {
  try {
    const users = await User.find().select('-password');
    res.status(200).json(users);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

export const updateUserProfile = async (req: AdminRequest, res: Response) => {
  const { userId } = req.params;
  const updates = req.body;
  try {
    const user = await User.findByIdAndUpdate(userId, updates, { new: true });
    if (!user) return res.status(404).json({ message: 'User not found.' });

    await AuditLog.create({
      user: user._id,
      action: 'UPDATE_USER_PROFILE',
      ip: req.ip || '127.0.0.1',
      details: `Profile updated by admin: ${JSON.stringify(updates)}`
    });

    res.status(200).json({ message: 'User updated successfully.', user });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// 4. Dynamic Games Registry CRUD
export const getPlatformGames = async (req: AdminRequest, res: Response) => {
  try {
    const games = await PlatformGame.find();
    res.status(200).json(games);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

export const createPlatformGame = async (req: AdminRequest, res: Response) => {
  try {
    const game = await PlatformGame.create(req.body);
    await AuditLog.create({
      action: 'CREATE_GAME',
      ip: req.ip || '127.0.0.1',
      details: `Created game: ${game.name} (${game.slug})`
    });
    res.status(201).json({ message: 'Game registered successfully.', game });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

export const updatePlatformGame = async (req: AdminRequest, res: Response) => {
  const { gameId } = req.params;
  try {
    const game = await PlatformGame.findByIdAndUpdate(gameId, req.body, { new: true });
    if (!game) return res.status(404).json({ message: 'Game profile not found.' });

    await AuditLog.create({
      action: 'UPDATE_GAME',
      ip: req.ip || '127.0.0.1',
      details: `Updated game parameters: ${game.name}`
    });

    res.status(200).json({ message: 'Game settings updated.', game });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// 5. Reports Resolution Center
export const getReportsList = async (req: AdminRequest, res: Response) => {
  try {
    const reports = await Report.find()
      .populate('reporter', 'username email')
      .populate('accused', 'username email')
      .sort({ createdAt: -1 });
    res.status(200).json(reports);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

export const resolveReport = async (req: AdminRequest, res: Response) => {
  const { reportId } = req.params;
  const { status, resolution } = req.body;
  try {
    const report = await Report.findByIdAndUpdate(reportId, { status, resolution }, { new: true });
    if (!report) return res.status(404).json({ message: 'Report ticket not found.' });

    await AuditLog.create({
      action: 'RESOLVE_REPORT',
      ip: req.ip || '127.0.0.1',
      details: `Resolved report ticket [${reportId}] status as ${status}`
    });

    res.status(200).json({ message: 'Report resolved successfully.', report });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};
