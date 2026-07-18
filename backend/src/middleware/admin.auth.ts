import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { Admin } from '../models';

// Express request extending structure to bind active admin session payloads
export interface AdminRequest extends Request {
  admin?: any;
}

// Authenticate Admin JWT token and verify session state
export const authenticateAdmin = async (req: AdminRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'Admin authorization token required.' });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret') as any;
    const admin = await Admin.findById(decoded.id);
    if (!admin) return res.status(401).json({ message: 'Admin profile not found.' });

    // Enforce active session whitelist checks
    if (admin.activeSessions && !admin.activeSessions.includes(token)) {
      return res.status(401).json({ message: 'Session expired or revoked.' });
    }

    req.admin = admin;
    next();
  } catch (err: any) {
    return res.status(403).json({ message: 'Admin token signature invalid or expired.' });
  }
};

// Validate that the active administrator has one of the allowed role classifications
export const requireRole = (allowedRoles: string[]) => {
  return (req: AdminRequest, res: Response, next: NextFunction) => {
    if (!req.admin) return res.status(401).json({ message: 'Unauthorized.' });
    if (!allowedRoles.includes(req.admin.role)) {
      return res.status(403).json({ message: 'Access denied: Insufficient role permissions.' });
    }
    next();
  };
};
