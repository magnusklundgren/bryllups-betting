import { Request, Response, NextFunction } from 'express';
import { db } from '../db';

export interface AuthenticatedRequest extends Request {
  userId?: string;
  user?: {
    id: string;
    name: string;
    balance: number;
  };
}

export function authMiddleware(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }

  const userId = authHeader.split(' ')[1];
  if (!userId) {
    return next();
  }

  try {
    const user = db.prepare('SELECT id, name, balance FROM users WHERE id = ?').get(userId) as {
      id: string;
      name: string;
      balance: number;
    } | undefined;

    if (user) {
      db.prepare('UPDATE users SET last_active_at = CURRENT_TIMESTAMP WHERE id = ?').run(userId);
      req.userId = user.id;
      req.user = user;
    }
  } catch (error) {
    console.error('Error in authMiddleware:', error);
  }

  next();
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({ error: 'Du skal være logget ind for at udføre denne handling.' });
  }
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const expectedPin = process.env.ADMIN_PIN;

  // Without a PIN, nobody gets in. A default would be public, since this code is.
  if (!expectedPin || req.headers['x-admin-token'] !== expectedPin) {
    return res.status(403).json({ error: 'Adgang nægtet. Ugyldig admin PIN.' });
  }
  next();
}
