import { Response } from 'express';
import { Notification } from '../models';
import { AuthRequest } from '../middleware/auth';

// Fetch all notifications for the authenticated user
export const getNotifications = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });

    const notifications = await Notification.find({ user: req.user.id })
      .sort({ createdAt: -1 });

    return res.json(notifications);
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

// Mark a single notification as read
export const markNotificationRead = async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });

    const notification = await Notification.findOne({ _id: id, user: req.user.id });
    if (!notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    notification.read = true;
    await notification.save();

    return res.json({ message: 'Notification marked as read', notification });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

// Clear all notifications for the user
export const clearNotifications = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });

    await Notification.deleteMany({ user: req.user.id });

    return res.json({ message: 'All notifications cleared successfully' });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};
