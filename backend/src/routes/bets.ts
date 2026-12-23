import { Router, Response } from 'express';
import { db, runInTransaction } from '../db';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth';
import { randomUUID } from 'crypto';

const router = Router();

// Place a bet
router.post('/', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const { marketId, prediction, amount } = req.body;
  const user = req.user!;

  if (typeof marketId !== 'string' || (prediction !== 'yes' && prediction !== 'no') || !amount) {
    return res.status(400).json({ error: 'Ugyldige input-parametre.' });
  }

  const betAmount = Number(amount);
  if (!Number.isSafeInteger(betAmount) || betAmount <= 0) {
    return res.status(400).json({ error: 'Beløbet skal være et positivt helt tal.' });
  }

  try {
    const newBalance = runInTransaction(() => {
      // 1. Re-fetch user balance to ensure we have the absolute latest state
      const currentUser = db.prepare('SELECT balance FROM users WHERE id = ?').get(user.id) as {
        balance: number;
      } | undefined;

      if (!currentUser) {
        throw new Error('USER_NOT_FOUND');
      }

      if (currentUser.balance < betAmount) {
        throw new Error('INSUFFICIENT_FUNDS');
      }

      // 2. Fetch market status
      const market = db.prepare('SELECT status FROM markets WHERE id = ?').get(marketId) as {
        status: string;
      } | undefined;

      if (!market) {
        throw new Error('MARKET_NOT_FOUND');
      }

      if (market.status !== 'active') {
        throw new Error('MARKET_NOT_ACTIVE');
      }

      // 3. Deduct balance from user
      db.prepare('UPDATE users SET balance = balance - ? WHERE id = ?').run(betAmount, user.id);

      // 4. Insert the bet
      const id = randomUUID();
      db.prepare(`
        INSERT INTO bets (id, user_id, market_id, prediction, amount)
        VALUES (?, ?, ?, ?, ?)
      `).run(id, user.id, marketId, prediction, betAmount);

      return currentUser.balance - betAmount;
    });

    return res.status(201).json({
      message: 'Væddemål placeret med succes.',
      newBalance
    });

  } catch (error: any) {
    console.error('Error placing bet:', error);

    if (error.message === 'USER_NOT_FOUND') {
      return res.status(404).json({ error: 'Bruger ikke fundet.' });
    }
    if (error.message === 'INSUFFICIENT_FUNDS') {
      return res.status(400).json({ error: 'Du har ikke nok tokens til at placere dette væddemål.' });
    }
    if (error.message === 'MARKET_NOT_FOUND') {
      return res.status(404).json({ error: 'Markedet findes ikke.' });
    }
    if (error.message === 'MARKET_NOT_ACTIVE') {
      return res.status(400).json({ error: 'Dette marked er lukket for væddemål.' });
    }

    return res.status(500).json({ error: 'Der opstod en intern fejl under placering af væddemålet.' });
  }
});

export default router;
