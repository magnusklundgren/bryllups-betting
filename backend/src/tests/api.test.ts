import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import os from 'node:os';
import path from 'node:path';

// The database opens when the app is loaded, so point it somewhere temporary first
const dbDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bryllups-betting-'));
process.env.DB_DIR = dbDir;
process.env.ADMIN_PIN = 'test-pin';

import { app } from '../app';
import { db } from '../db';
import { multiplier, payout } from '../payout';

const ANNA = 'anna-0000-0000-0000';
const BO = 'bo-000000-0000-0000';
const MARKET = 'seed-1';

let server: Server;
let base: string;

interface Reply { status: number; body: any }

async function api(method: string, url: string, { as, pin, body }: { as?: string; pin?: string; body?: unknown } = {}): Promise<Reply> {
  const res = await fetch(base + url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(as && { Authorization: `Bearer ${as}` }),
      ...(pin && { 'X-Admin-Token': pin }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

const host = (method: string, url: string, body: unknown = {}) => api(method, `/api/markets/admin${url}`, { pin: 'test-pin', body });
const bet = (as: string, prediction: string, amount: unknown, marketId = MARKET) =>
  api('POST', '/api/bets', { as, body: { marketId, prediction, amount } });
const balance = async (as: string) => (await api('GET', '/api/users/me', { as })).body.user.balance;
const market = async (id = MARKET) => (await api('GET', '/api/markets')).body.find((m: any) => m.id === id);

before(async () => {
  server = app.listen(0);
  await once(server, 'listening');
  base = `http://localhost:${(server.address() as AddressInfo).port}`;
});

after(() => {
  server.close();
  db.close();
  fs.rmSync(dbDir, { recursive: true, force: true });
});

beforeEach(async () => {
  assert.equal((await host('POST', '/reset')).status, 200);
  await api('POST', '/api/users', { body: { id: ANNA, name: 'Anna' } });
  await api('POST', '/api/users', { body: { id: BO, name: 'Bo' } });
});

describe('guests', () => {
  test('start with 1000 tokens, and joining again keeps the balance', async () => {
    assert.equal(await balance(ANNA), 1000);
    await bet(ANNA, 'yes', 300);
    const again = await api('POST', '/api/users', { body: { id: ANNA, name: 'Anna J' } });
    assert.deepEqual(again.body, { id: ANNA, name: 'Anna J', balance: 700 });
  });

  test('need a name, and an id that is hard to guess', async () => {
    for (const body of [{}, { id: ANNA }, { id: ANNA, name: '  ' }, { id: 'short', name: 'X' }, { id: { a: 1 }, name: 'X' }, { id: ANNA, name: 'x'.repeat(41) }]) {
      assert.equal((await api('POST', '/api/users', { body })).status, 400, JSON.stringify(body));
    }
  });

  test('can get 100 tokens only when they have none', async () => {
    assert.equal((await api('POST', '/api/users/bailout', { as: ANNA })).status, 400);
    await bet(ANNA, 'yes', 1000);
    assert.equal((await api('POST', '/api/users/bailout', { as: ANNA })).body.balance, 100);
  });

  test('never see the id that logs another guest in', async () => {
    const suggested = await api('POST', '/api/markets/suggest', { as: BO, body: { question: 'Regner det i morgen?' } });
    await host('PUT', `/${suggested.body.id}/approve`, { question: 'Regner det i morgen?' });
    await bet(BO, 'yes', 100);
    await host('POST', `/${MARKET}/resolve`, { outcome: 'yes' });

    for (const url of ['/api/users/leaderboard', '/api/markets']) {
      const { body } = await api('GET', url);
      assert.ok(JSON.stringify(body).includes('Bo'), `${url} shows Bo`);
      assert.ok(!JSON.stringify(body).includes(BO), `${url} hides the id`);
    }
  });
});

describe('betting', () => {
  test('takes the tokens and moves the odds', async () => {
    assert.deepEqual((await market()).odds, { yes: 2, no: 2 });
    assert.equal((await bet(ANNA, 'yes', 500)).body.newBalance, 500);
    assert.deepEqual((await market()).odds, { yes: 1.5, no: 3 });
  });

  test('refuses invalid bets and takes nothing', async () => {
    for (const amount of [0, -100, 1.5, '12abc', null, 1001, 1e21]) {
      assert.equal((await bet(ANNA, 'yes', amount)).status, 400, String(amount));
    }
    assert.equal((await bet(ANNA, 'maybe', 100)).status, 400);
    assert.equal((await bet(ANNA, 'yes', 100, 'missing')).status, 404);
    assert.equal((await bet('unknown-guest-0000', 'yes', 100)).status, 401);
    assert.equal(await balance(ANNA), 1000);
  });

  test('is closed once the host locks the question', async () => {
    await host('PUT', `/${MARKET}/lock`);
    assert.equal((await bet(ANNA, 'yes', 100)).status, 400);
    assert.equal(await balance(ANNA), 1000);
  });
});

describe('payouts', () => {
  test('winners share the pool, and losers get nothing', async () => {
    await bet(ANNA, 'yes', 100);
    await bet(BO, 'no', 300);
    await host('POST', `/${MARKET}/resolve`, { outcome: 'yes' });
    // Pool 1400, of which 600 on yes: 100 * 1400 / 600 = 233.3
    assert.equal(await balance(ANNA), 900 + 233);
    assert.equal(await balance(BO), 700);
  });

  test('the payout shown is the payout received', async () => {
    // The odds are 2.3333. Rounded to 2.33 they would show 1000 * 2.33 = 2330, not 2333.
    await bet(ANNA, 'yes', 1000);
    await bet(BO, 'no', 1000);
    db.prepare('UPDATE markets SET ghost_yes = 200, ghost_no = 600 WHERE id = ?').run(MARKET);
    await host('POST', `/${MARKET}/resolve`, { outcome: 'yes' });
    const [winner] = (await market()).winners;
    assert.equal(winner.payout, await balance(ANNA));
    assert.equal(winner.payout, 2333);
    db.prepare('UPDATE markets SET ghost_yes = 500, ghost_no = 500 WHERE id = ?').run(MARKET);
  });

  test('a question is only paid out once', async () => {
    await bet(ANNA, 'yes', 100);
    await host('POST', `/${MARKET}/resolve`, { outcome: 'yes' });
    const paid = await balance(ANNA);
    assert.equal((await host('POST', `/${MARKET}/resolve`, { outcome: 'yes' })).status, 400);
    assert.equal(await balance(ANNA), paid);
  });

  test('never exceed the pool', () => {
    for (const [yes, no] of [[0, 1], [1, 0], [333, 77], [5000, 3]]) {
      const pools = { yes, no, ghostYes: 500, ghostNo: 500 };
      assert.ok(payout(yes, pools, 'yes') <= yes + no + 1000);
      assert.ok(multiplier(pools, 'yes') > 1);
    }
  });
});

describe('the host', () => {
  test('approves suggestions before guests see them', async () => {
    const { body } = await api('POST', '/api/markets/suggest', { as: ANNA, body: { question: 'Danser præsten?' } });
    assert.equal(await market(body.id), undefined);
    assert.equal((await host('POST', `/${body.id}/resolve`, { outcome: 'yes' })).status, 400);
    await host('PUT', `/${body.id}/approve`, { question: 'Danser præsten før kl. 23?' });
    assert.equal((await market(body.id)).question, 'Danser præsten før kl. 23?');
  });

  test('can reset the game after guests have bet and suggested questions', async () => {
    const { body } = await api('POST', '/api/markets/suggest', { as: ANNA, body: { question: 'Danser præsten?' } });
    await host('PUT', `/${body.id}/approve`, { question: 'Danser præsten?' });
    await bet(BO, 'yes', 100, body.id);
    await host('POST', `/${MARKET}/resolve`, { outcome: 'no' });

    assert.equal((await host('POST', '/reset')).status, 200);
    assert.deepEqual((await api('GET', '/api/users/leaderboard')).body, []);
    const markets = (await api('GET', '/api/markets')).body;
    assert.deepEqual([...new Set(markets.map((m: any) => m.status))], ['active']);
    assert.equal(markets.length, 5);
  });

  test('needs the PIN for every action, and there is no default PIN', async () => {
    const routes: Array<[string, string]> = [['GET', '/pending'], ['PUT', '/seed-1/approve'], ['PUT', '/seed-1/lock'], ['POST', '/seed-1/resolve'], ['POST', '/reset']];
    const refused = async (pin?: string) => {
      for (const [method, url] of routes) {
        const { status } = await api(method, `/api/markets/admin${url}`, { pin, body: method === 'GET' ? undefined : {} });
        assert.equal(status, 403, `${method} ${url} with ${pin}`);
      }
    };
    await refused();
    await refused('1234');
    delete process.env.ADMIN_PIN;
    try {
      await refused();
      await refused('1234');
    } finally {
      process.env.ADMIN_PIN = 'test-pin';
    }
  });

  test('a PIN that is short enough to guess opens nothing', async () => {
    process.env.ADMIN_PIN = '1234';
    try {
      assert.equal((await api('GET', '/api/markets/admin/pending', { pin: '1234' })).status, 403);
    } finally {
      process.env.ADMIN_PIN = 'test-pin';
    }
    assert.equal((await api('GET', '/api/markets/admin/pending', { pin: 'test-pin' })).status, 200);
  });
});
