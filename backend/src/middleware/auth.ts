import { createHash, timingSafeEqual } from 'crypto';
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

// Nothing limits how often someone can guess, so a short PIN could be found by trying them all
export const MIN_PIN_LENGTH = 8;

const sha256 = (value: string) => createHash('sha256').update(value).digest();

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const expectedPin = process.env.ADMIN_PIN ?? '';
  const givenPin = req.header('x-admin-token') ?? '';

  // Without a long enough PIN, nobody gets in. A default would be public, since this code is.
  if (expectedPin.length < MIN_PIN_LENGTH || !timingSafeEqual(sha256(givenPin), sha256(expectedPin))) {
    return res.status(403).json({ error: 'Adgang nægtet. Ugyldig admin PIN.' });
  }
  next();
}
