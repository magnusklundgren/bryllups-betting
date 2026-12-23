import { Router, Response } from 'express';
import { db, runInTransaction } from '../db';
import { AuthenticatedRequest, requireAuth, requireAdmin } from '../middleware/auth';
import { randomUUID } from 'crypto';
import { multiplier, payout } from '../payout';

const router = Router();

// Helper to calculate odds
interface MarketDbResult {
  id: string;
  creator_id: string | null;
  creator_name: string | null;
  question: string;
  status: 'pending' | 'active' | 'locked' | 'resolved';
  outcome: 'yes' | 'no' | null;
  ghost_yes: number;
  ghost_no: number;
  real_yes: number;
  real_no: number;
  created_at: string;
}

function calculateOdds(market: MarketDbResult) {
  const pools = { yes: market.real_yes, no: market.real_no, ghostYes: market.ghost_yes, ghostNo: market.ghost_no };

  return {
    id: market.id,
    question: market.question,
    status: market.status,
    outcome: market.outcome,
    creatorName: market.creator_name,
    pools: { ...pools, total: pools.yes + pools.no },
    odds: {
      yes: Number(multiplier(pools, 'yes').toFixed(2)),
      no: Number(multiplier(pools, 'no').toFixed(2))
    },
    createdAt: market.created_at
  };
}

// Fetch all active, locked, and resolved markets
router.get('/', (req, res) => {
  try {
    const markets = db.prepare(`
      SELECT m.id, m.creator_id, u.name as creator_name, m.question, m.status, m.outcome, m.ghost_yes, m.ghost_no, m.created_at,
             COALESCE(SUM(CASE WHEN b.prediction = 'yes' THEN b.amount ELSE 0 END), 0) as real_yes,
             COALESCE(SUM(CASE WHEN b.prediction = 'no' THEN b.amount ELSE 0 END), 0) as real_no
      FROM markets m
      LEFT JOIN users u ON m.creator_id = u.id
      LEFT JOIN bets b ON m.id = b.market_id
      WHERE m.status IN ('active', 'locked', 'resolved')
      GROUP BY m.id
      ORDER BY m.created_at DESC
    `).all() as any as MarketDbResult[];

    const result = markets.map(market => {
      const oddsObj = calculateOdds(market);
      let winners: any[] = [];
      if (market.status === 'resolved' && market.outcome) {
        const outcome = market.outcome;
        const bets = db.prepare(`
          SELECT u.name, b.amount
          FROM bets b
          JOIN users u ON b.user_id = u.id
          WHERE b.market_id = ? AND b.prediction = ?
          ORDER BY b.amount DESC
          LIMIT 5
        `).all(market.id, outcome) as Array<{ name: string; amount: number }>;
        // Not from the odds shown, which are rounded to two decimals
        winners = bets.map(bet => ({ ...bet, payout: payout(bet.amount, oddsObj.pools, outcome) }));
      }
      return {
        ...oddsObj,
        winners
      };
    });
    return res.json(result);
  } catch (error) {
    console.error('Error in GET /api/markets:', error);
    return res.status(500).json({ error: 'Kunne ikke hente markeder.' });
  }
});

// User suggests a market
router.post('/suggest', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const { question } = req.body;
  const user = req.user!;

  if (typeof question !== 'string' || question.trim().length < 5) {
    return res.status(400).json({ error: 'Spørgsmålet skal være mindst 5 tegn langt.' });
  }
  // Same limit as the input field
  if (question.trim().length > 150) {
    return res.status(400).json({ error: 'Spørgsmålet må højst være 150 tegn.' });
  }

  try {
    const id = randomUUID();
    db.prepare(`
      INSERT INTO markets (id, creator_id, question, status, ghost_yes, ghost_no)
      VALUES (?, ?, ?, 'pending', 500, 500)
    `).run(id, user.id, question.trim());

    return res.status(201).json({ message: 'Forslag indsendt til godkendelse.', id });
  } catch (error) {
    console.error('Error in POST /api/markets/suggest:', error);
    return res.status(500).json({ error: 'Kunne ikke indsende forslag.' });
  }
});

// --- ADMIN ROUTES ---

// View pending suggestions
router.get('/admin/pending', requireAdmin, (req, res) => {
  try {
    const markets = db.prepare(`
      SELECT m.id, m.question, u.name as creator_name, m.created_at
      FROM markets m
      LEFT JOIN users u ON m.creator_id = u.id
      WHERE m.status = 'pending'
      ORDER BY m.created_at ASC
    `).all();

    return res.json(markets);
  } catch (error) {
    console.error('Error in GET /api/admin/pending:', error);
    return res.status(500).json({ error: 'Kunne ikke hente afventende markeder.' });
  }
});

// Approve & activate market
router.put('/admin/:id/approve', requireAdmin, (req, res) => {
  const { id } = req.params;
  const { question } = req.body;

  if (typeof question !== 'string' || question.trim().length < 5) {
    return res.status(400).json({ error: 'Spørgsmålet skal være mindst 5 tegn.' });
  }

  try {
    const result = db.prepare(`
      UPDATE markets
      SET question = ?, status = 'active'
      WHERE id = ? AND status = 'pending'
    `).run(question.trim(), id);

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Afventende marked ikke fundet.' });
    }

    return res.json({ message: 'Marked godkendt og sat i gang.' });
  } catch (error) {
    console.error('Error in PUT /api/admin/:id/approve:', error);
    return res.status(500).json({ error: 'Kunne ikke godkende marked.' });
  }
});

// Lock market
router.put('/admin/:id/lock', requireAdmin, (req, res) => {
  const { id } = req.params;

  try {
    const result = db.prepare(`
      UPDATE markets
      SET status = 'locked'
      WHERE id = ? AND status = 'active'
    `).run(id);

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Aktivt marked ikke fundet.' });
    }

    return res.json({ message: 'Markedet er nu låst for væddemål.' });
  } catch (error) {
    console.error('Error in PUT /api/admin/:id/lock:', error);
    return res.status(500).json({ error: 'Kunne ikke låse marked.' });
  }
});

// Resolve market
router.post('/admin/:id/resolve', requireAdmin, (req, res) => {
  const { id } = req.params;
  const { outcome } = req.body;

  if (outcome !== 'yes' && outcome !== 'no') {
    return res.status(400).json({ error: 'Ugyldigt resultat. Skal være enten "yes" eller "no".' });
  }

  try {
    const market = db.prepare('SELECT id, status, ghost_yes, ghost_no FROM markets WHERE id = ?').get(id) as {
      id: string;
      status: string;
      ghost_yes: number;
      ghost_no: number;
    } | undefined;

    if (!market) {
      return res.status(404).json({ error: 'Markedet findes ikke.' });
    }

    if (market.status === 'pending') {
      return res.status(400).json({ error: 'Markedet er ikke godkendt endnu.' });
    }

    if (market.status === 'resolved') {
      return res.status(400).json({ error: 'Markedet er allerede afgjort.' });
    }

    // Run resolving transaction
    runInTransaction(() => {
      // 1. Get real bet totals
      const realBets = db.prepare(`
        SELECT
          COALESCE(SUM(CASE WHEN prediction = 'yes' THEN amount ELSE 0 END), 0) as real_yes,
          COALESCE(SUM(CASE WHEN prediction = 'no' THEN amount ELSE 0 END), 0) as real_no
        FROM bets
        WHERE market_id = ?
      `).get(id) as { real_yes: number; real_no: number };

      const pools = { yes: realBets.real_yes, no: realBets.real_no, ghostYes: market.ghost_yes, ghostNo: market.ghost_no };

      // 2. Fetch all bets for this market
      const bets = db.prepare('SELECT user_id, prediction, amount FROM bets WHERE market_id = ?').all(id) as Array<{
        user_id: string;
        prediction: 'yes' | 'no';
        amount: number;
      }>;

      // 3. Payout winners
      const updateUserBalance = db.prepare('UPDATE users SET balance = balance + ? WHERE id = ?');
      for (const bet of bets) {
        if (bet.prediction === outcome) {
          updateUserBalance.run(payout(bet.amount, pools, outcome), bet.user_id);
        }
      }

      // 4. Update market status to resolved and record the outcome
      db.prepare(`
        UPDATE markets
        SET status = 'resolved', outcome = ?
        WHERE id = ?
      `).run(outcome, id);
    });

    return res.json({ message: `Markedet afgjort. Vinder: ${outcome.toUpperCase()}` });
  } catch (error) {
    console.error('Error in POST /api/admin/:id/resolve:', error);
    return res.status(500).json({ error: 'Kunne ikke afgøre markedet.' });
  }
});

// Reset game state
router.post('/admin/reset', requireAdmin, (req, res) => {
  try {
    runInTransaction(() => {
      // 1. Clear all bets
      db.prepare('DELETE FROM bets').run();
      
      // 2. Delete user suggested markets. Before the users, since they refer to them.
      db.prepare("DELETE FROM markets WHERE id NOT LIKE 'seed-%'").run();

      // 3. Clear all users (removes disconnected teams/players completely)
      db.prepare('DELETE FROM users').run();

      // 4. Reset seed markets back to active and unresolved
      db.prepare(`
        UPDATE markets
        SET status = 'active', outcome = NULL
        WHERE id LIKE 'seed-%'
      `).run();
    });
    return res.json({ message: 'Spillet er nulstillet. Alle hold og væddemål er slettet.' });
  } catch (error) {
    console.error('Error in POST /api/admin/reset:', error);
    return res.status(500).json({ error: 'Kunne ikke nulstille spillet.' });
  }
});

export default router;
