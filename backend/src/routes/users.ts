import { Router, Response } from 'express';
import { db } from '../db';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth';

const router = Router();

// Create or retrieve user
router.post('/', (req, res) => {
  const { id } = req.body;
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';

  // The id is the guest's only credential, so it must be hard to guess
  if (typeof id !== 'string' || id.length < 16 || id.length > 64 || !name) {
    return res.status(400).json({ error: 'ID og navn er påkrævet.' });
  }
  if (name.length > 40) {
    return res.status(400).json({ error: 'Navnet må højst være 40 tegn.' });
  }

  try {
    // Check if user exists
    const existingUser = db.prepare('SELECT id, name, balance FROM users WHERE id = ?').get(id) as {
      id: string;
      name: string;
      balance: number;
    } | undefined;

    if (existingUser) {
      // Update name and active timestamp if they exist
      db.prepare('UPDATE users SET name = ?, last_active_at = CURRENT_TIMESTAMP WHERE id = ?').run(name, id);
      const updatedUser = db.prepare('SELECT id, name, balance FROM users WHERE id = ?').get(id);
      return res.json(updatedUser);
    }

    // Create new user
    db.prepare('INSERT INTO users (id, name, balance) VALUES (?, ?, 1000)').run(id, name);
    const newUser = db.prepare('SELECT id, name, balance FROM users WHERE id = ?').get(id);
    return res.status(201).json(newUser);
  } catch (error) {
    console.error('Error in POST /api/users:', error);
    return res.status(500).json({ error: 'Kunne ikke oprette eller hente bruger.' });
  }
});

// Fetch current user info and their bets
router.get('/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    
    // Get user's bets
    const bets = db.prepare(`
      SELECT b.id, b.market_id, b.prediction, b.amount, b.created_at,
             m.question, m.status as market_status, m.outcome as market_outcome
      FROM bets b
      JOIN markets m ON b.market_id = m.id
      WHERE b.user_id = ?
      ORDER BY b.created_at DESC
    `).all(user.id);

    return res.json({
      user,
      bets
    });
  } catch (error) {
    console.error('Error in GET /api/users/me:', error);
    return res.status(500).json({ error: 'Kunne ikke hente brugeroplysninger.' });
  }
});

// Request bailout (pity tokens)
router.post('/bailout', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;

  if (user.balance > 0) {
    return res.status(400).json({ error: 'Du kan kun anmode om kærlighedshjælp, hvis din balance er 0.' });
  }

  try {
    db.prepare('UPDATE users SET balance = 100 WHERE id = ?').run(user.id);
    return res.json({ message: 'Du har modtaget 100 kærlighedstokens!', balance: 100 });
  } catch (error) {
    console.error('Error in POST /api/users/bailout:', error);
    return res.status(500).json({ error: 'Kunne ikke gennemføre kærlighedshjælp.' });
  }
});

// Fetch leaderboard
router.get('/leaderboard', (req, res) => {
  try {
    // Never include the id: it is what logs a guest in.
    // Standard connection timeout of 3 minutes for "disconnected" players/teams
    const leaderboard = db.prepare(`
      SELECT name, balance,
             (last_active_at > datetime('now', '-3 minutes')) as active
      FROM users
      ORDER BY balance DESC, name ASC
    `).all() as Array<{ name: string; balance: number; active: number }>;

    // Map active to boolean
    const result = leaderboard.map(player => ({
      ...player,
      active: player.active === 1
    }));

    return res.json(result);
  } catch (error) {
    console.error('Error in GET /api/leaderboard:', error);
    return res.status(500).json({ error: 'Kunne ikke hente leaderboard.' });
  }
});

export default router;
