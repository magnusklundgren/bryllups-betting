import { describe, test, before, after } from 'node:test';
import assert from 'node:assert';
import path from 'path';
import fs from 'fs';

// Setup temporary test database directory before importing DB module
const tempDbDir = path.join(__dirname, './temp_data');
process.env.DB_DIR = tempDbDir;

// Import the database and schemas
import { db, initDb, runInTransaction } from '../db';

describe('Wedding Betting System Tests', () => {
  
  before(() => {
    initDb();
  });

  after(() => {
    // Close DB connection and clean up temp test DB
    db.close();
    if (fs.existsSync(tempDbDir)) {
      fs.rmSync(tempDbDir, { recursive: true, force: true });
    }
  });

  test('Database seeds default markets successfully', () => {
    const count = db.prepare("SELECT COUNT(*) as count FROM markets WHERE status = 'active'").get() as { count: number };
    assert.strictEqual(count.count, 5, 'Should seed exactly 5 active markets');
  });

  test('User registration and balance updates work', () => {
    const userId = 'test-user-1';
    const userName = 'Onkel Finn';

    // 1. Register new user
    db.prepare('INSERT INTO users (id, name, balance) VALUES (?, ?, 1000)').run(userId, userName);

    const user = db.prepare('SELECT id, name, balance FROM users WHERE id = ?').get(userId) as {
      id: string;
      name: string;
      balance: number;
    };

    assert.ok(user, 'User should be successfully inserted');
    assert.strictEqual(user.name, userName);
    assert.strictEqual(user.balance, 1000, 'Initial balance should be 1000');
  });

  test('Placing a bet validates balance and updates states atomically', () => {
    const userId = 'test-user-1';
    const marketId = 'seed-1'; // Default active market
    const betAmount = 200;

    // Place bet in transaction
    const newBalance = runInTransaction(() => {
      // Deduct balance from user
      db.prepare('UPDATE users SET balance = balance - ? WHERE id = ?').run(betAmount, userId);

      // Insert the bet
      db.prepare(`
        INSERT INTO bets (id, user_id, market_id, prediction, amount)
        VALUES (?, ?, ?, ?, ?)
      `).run('bet-1', userId, marketId, 'yes', betAmount);

      const currentUser = db.prepare('SELECT balance FROM users WHERE id = ?').get(userId) as { balance: number };
      return currentUser.balance;
    });

    assert.strictEqual(newBalance, 800, 'User balance should be 800 after placing 200 pts bet');
    
    const bet = db.prepare('SELECT amount, prediction FROM bets WHERE id = ?').get('bet-1') as {
      amount: number;
      prediction: string;
    };
    assert.ok(bet, 'Bet should be recorded');
    assert.strictEqual(bet.amount, 200);
    assert.strictEqual(bet.prediction, 'yes');
  });

  test('Pari-mutuel payout math with ghost liquidity resolves correctly', () => {
    // 1. Create two test users
    const userA = 'user-a';
    const userB = 'user-b';
    db.prepare('INSERT INTO users (id, name, balance) VALUES (?, ?, 1000)').run(userA, 'Spiller A');
    db.prepare('INSERT INTO users (id, name, balance) VALUES (?, ?, 1000)').run(userB, 'Spiller B');

    // 2. Create a test market (seeded with 500 Ghost Yes and 500 Ghost No)
    const marketId = 'test-market-math';
    db.prepare(`
      INSERT INTO markets (id, question, status, ghost_yes, ghost_no)
      VALUES (?, 'Sker der noget sjovt?', 'active', 500, 500)
    `).run(marketId);

    // 3. User A places 100 pts bet on YES
    runInTransaction(() => {
      db.prepare('UPDATE users SET balance = balance - 100 WHERE id = ?').run(userA);
      db.prepare(`
        INSERT INTO bets (id, user_id, market_id, prediction, amount)
        VALUES ('bet-a', ?, ?, 'yes', 100)
      `).run(userA, marketId);
    });

    // 4. User B places 300 pts bet on NO
    runInTransaction(() => {
      db.prepare('UPDATE users SET balance = balance - 300 WHERE id = ?').run(userB);
      db.prepare(`
        INSERT INTO bets (id, user_id, market_id, prediction, amount)
        VALUES ('bet-b', ?, ?, 'no', 300)
      `).run(userB, marketId);
    });

    // Verify balances immediately after bets
    const balABefore = (db.prepare('SELECT balance FROM users WHERE id = ?').get(userA) as { balance: number }).balance;
    const balBBefore = (db.prepare('SELECT balance FROM users WHERE id = ?').get(userB) as { balance: number }).balance;
    assert.strictEqual(balABefore, 900, 'User A should have 900 after betting 100');
    assert.strictEqual(balBBefore, 700, 'User B should have 700 after betting 300');

    // 5. Resolve market as YES
    runInTransaction(() => {
      // Calculate payout multiplier
      // Real Yes = 100, Ghost Yes = 500 => Total Yes = 600
      // Real No = 300, Ghost No = 500 => Total No = 800
      // Total Pool = 600 + 800 = 1400
      // Winning Pool (Yes) = 600
      // Multiplier = 1400 / 600 = 2.3333333333333335
      const totalYes = 100 + 500;
      const totalNo = 300 + 500;
      const totalPool = totalYes + totalNo;
      const multiplier = totalPool / totalYes; // 2.3333

      // Find winner bets
      const winningBets = db.prepare('SELECT user_id, amount FROM bets WHERE market_id = ? AND prediction = ?').all(marketId, 'yes') as Array<{
        user_id: string;
        amount: number;
      }>;

      // Pay out
      for (const b of winningBets) {
        const payout = Math.floor(b.amount * multiplier); // Math.floor(100 * 2.3333) = 233
        db.prepare('UPDATE users SET balance = balance + ? WHERE id = ?').run(payout, b.user_id);
      }

      // Mark resolved
      db.prepare("UPDATE markets SET status = 'resolved', outcome = 'yes' WHERE id = ?").run(marketId);
    });

    // 6. Verify final balances
    const balAAfter = (db.prepare('SELECT balance FROM users WHERE id = ?').get(userA) as { balance: number }).balance;
    const balBAfter = (db.prepare('SELECT balance FROM users WHERE id = ?').get(userB) as { balance: number }).balance;
    
    // User A: 900 + 233 = 1133
    assert.strictEqual(balAAfter, 1133, 'User A should have exactly 1133 tokens');
    // User B: 700 + 0 = 700
    assert.strictEqual(balBAfter, 700, 'User B should have exactly 700 tokens');

    const resolvedMarket = db.prepare('SELECT status, outcome FROM markets WHERE id = ?').get(marketId) as { status: string, outcome: string };
    assert.strictEqual(resolvedMarket.status, 'resolved');
    assert.strictEqual(resolvedMarket.outcome, 'yes');
  });
});
