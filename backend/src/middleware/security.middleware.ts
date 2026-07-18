import { Request, Response, NextFunction } from 'express';
import { AuthRequest } from './auth';
import { User } from '../models';

// 1. Prevent NoSQL query injections by sanitizing req params/query/body keys
export const sanitizeMongo = (req: Request, res: Response, next: NextFunction) => {
  const sanitize = (obj: any) => {
    if (obj instanceof Object) {
      for (const key in obj) {
        if (key.startsWith('$') || key.includes('.')) {
          delete obj[key];
        } else {
          sanitize(obj[key]);
        }
      }
    }
  };
  if (req.body) sanitize(req.body);
  if (req.query) sanitize(req.query);
  if (req.params) sanitize(req.params);
  next();
};

// 2. Prevent XSS injections by removing HTML/Script tag codes from body strings
export const sanitizeXSS = (req: Request, res: Response, next: NextFunction) => {
  const clean = (obj: any) => {
    if (obj instanceof Object) {
      for (const key in obj) {
        if (typeof obj[key] === 'string') {
          obj[key] = obj[key].replace(/<[^>]*>/g, ''); // Basic script tag clean regex
        } else {
          clean(obj[key]);
        }
      }
    }
  };
  if (req.body) clean(req.body);
  next();
};

// 3. Device active session validator middleware
export const validateDeviceSession = async (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!req.user) return next();
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(401).json({ message: 'User profile not found.' });

    // Validate that the request session signature header is matching active session logs
    const sessionId = req.headers['x-device-session-id'];
    if (sessionId && user.deviceSessions && user.deviceSessions.length > 0) {
      const active = user.deviceSessions.some((s: any) => s.sessionId === sessionId);
      if (!active) {
        return res.status(401).json({ message: 'Session expired or logged out from this device.' });
      }
    }
    next();
  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};
export default {
  sanitizeMongo,
  sanitizeXSS,
  validateDeviceSession
};
