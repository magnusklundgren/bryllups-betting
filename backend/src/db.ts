import { DatabaseSync } from 'node:sqlite';
import path from 'path';
import fs from 'fs';

const dbDir = process.env.DB_DIR || path.join(__dirname, '../../data');
if (!fs.existsSync(dbDir)) {
	fs.mkdirSync(dbDir, { recursive: true });
}

const dbPath = path.join(dbDir, 'database.sqlite');
export const db = new DatabaseSync(dbPath);

// Enable WAL mode for better concurrency performance
db.exec('PRAGMA journal_mode = WAL;');

// Custom transaction runner since node:sqlite DatabaseSync lacks the .transaction helper
export function runInTransaction<T>(fn: () => T): T {
	db.exec('BEGIN TRANSACTION;');
	try {
		const result = fn();
		db.exec('COMMIT;');
		return result;
	} catch (error) {
		db.exec('ROLLBACK;');
		throw error;
	}
}

// Initialize database schema
export function initDb() {
	// Users Table
	db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      balance INTEGER DEFAULT 1000,
      last_active_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

	// Markets Table
	db.exec(`
    CREATE TABLE IF NOT EXISTS markets (
      id TEXT PRIMARY KEY,
      creator_id TEXT,
      question TEXT NOT NULL,
      status TEXT CHECK( status IN ('pending', 'active', 'locked', 'resolved') ) DEFAULT 'pending',
      outcome TEXT CHECK( outcome IN ('yes', 'no') ),
      ghost_yes INTEGER DEFAULT 500,
      ghost_no INTEGER DEFAULT 500,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(creator_id) REFERENCES users(id)
    );
  `);

	// Bets Table
	db.exec(`
    CREATE TABLE IF NOT EXISTS bets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      market_id TEXT NOT NULL,
      prediction TEXT CHECK( prediction IN ('yes', 'no') ) NOT NULL,
      amount INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id),
      FOREIGN KEY(market_id) REFERENCES markets(id)
    );
  `);

	// Seed default active markets if database is empty
	const count = db.prepare("SELECT COUNT(*) as count FROM markets").get() as { count: number };
	if (count.count === 0) {
		const seedMarkets = [
			{
				id: 'seed-1',
				question: 'Græder gommen under vielsen?',
				status: 'active',
				ghost_yes: 500,
				ghost_no: 500
			},
			{
				id: 'seed-2',
				question: 'Græder toastmasteren mindst 1.5 gang?',
				status: 'active',
				ghost_yes: 500,
				ghost_no: 500
			},
			{
				id: 'seed-3',
				question: 'Har gommen slipset i panden før 01:00?',
				status: 'active',
				ghost_yes: 500,
				ghost_no: 500
			},
			{
				id: 'seed-4',
				question: 'Spilder bruden eller gommen noget på sit tøj under middagen?',
				status: 'active',
				ghost_yes: 500,
				ghost_no: 500
			},
			{
				id: 'seed-5',
				question: 'Bliver der smadret mindst 1.5 stk. service?',
				status: 'active',
				ghost_yes: 500,
				ghost_no: 500
			}
		];

		const insert = db.prepare(`
      INSERT INTO markets (id, question, status, ghost_yes, ghost_no)
      VALUES (?, ?, ?, ?, ?)
    `);

		runInTransaction(() => {
			for (const m of seedMarkets) {
				insert.run(m.id, m.question, m.status, m.ghost_yes, m.ghost_no);
			}
		});
	}
}
