import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { connectDatabase, disconnectDatabase } from '../src/config/db';
import { ensureSystemSeedData } from '../src/services/seed.service';
import { escapeCsvCell } from '../src/modules/reports/reports.routes';

const app = createApp();

function extractCookies(setCookieHeader: string[] | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!setCookieHeader) return out;
  for (const raw of setCookieHeader) {
    const [pair] = raw.split(';');
    const idx = pair.indexOf('=');
    if (idx > 0) {
      out[pair.slice(0, idx).trim()] = decodeURIComponent(pair.slice(idx + 1).trim());
    }
  }
  return out;
}

function cookieHeaderFromMap(map: Record<string, string>): string {
  return Object.entries(map)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('; ');
}

describe('FINORA Backend Full Acceptance & Security Suite', () => {
  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    await connectDatabase(process.env.MONGODB_TEST_URI || 'mongodb://127.0.0.1:27017/finora_test');
  });

  beforeEach(async () => {
    const db = mongoose.connection.db;
    if (db) {
      const collections = await db.collections();
      for (const col of collections) {
        await col.deleteMany({});
      }
    }
    await ensureSystemSeedData();
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  async function registerAndLogin(email: string, name = 'Test User') {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ name, email, password: 'Password123' });
    expect(res.status).toBe(201);
    const cookies = extractCookies(res.headers['set-cookie'] as unknown as string[]);
    return {
      user: res.body.data.user,
      csrf: res.body.data.csrfToken as string,
      cookies
    };
  }

  it('rejects duplicate normalized email and never leaks passwordHash', async () => {
    const res1 = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Aarav', email: 'Aarav@Example.com', password: 'Password123' });
    expect(res1.status).toBe(201);
    expect(JSON.stringify(res1.body)).not.toContain('passwordHash');

    const res2 = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Duplicate', email: '  aarav@example.com ', password: 'Password123' });
    expect(res2.status).toBe(409);

    const badLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'aarav@example.com', password: 'WrongPassword1' });
    expect(badLogin.status).toBe(401);
    expect(badLogin.body.error.message).toBe('Invalid email or password');
  });

  it('rotates refresh tokens, detects reuse, and revokes session family', async () => {
    const userA = await registerAndLogin('rotate@finora.app');
    const originalRefresh = userA.cookies.finora_refresh;

    const r1 = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookieHeaderFromMap(userA.cookies))
      .set('X-CSRF-Token', userA.csrf);
    expect(r1.status).toBe(200);
    const newCookies = extractCookies(r1.headers['set-cookie'] as unknown as string[]);
    expect(newCookies.finora_refresh).not.toBe(originalRefresh);

    // Replay revoked refresh token -> triggers family revocation
    const replay = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookieHeaderFromMap(userA.cookies))
      .set('X-CSRF-Token', userA.csrf);
    expect(replay.status).toBe(401);

    // The newer token in the same family must now also be revoked!
    const afterRevoke = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookieHeaderFromMap(newCookies))
      .set('X-CSRF-Token', r1.body.data.csrfToken);
    expect(afterRevoke.status).toBe(401);
  });

  it('enforces integer paise, idempotency, transfers without affecting analytics, voiding, and cross-user isolation', async () => {
    const userA = await registerAndLogin('usera@finora.app', 'User A');
    const userB = await registerAndLogin('userb@finora.app', 'User B');

    // Create Bank & Cash wallets for User A
    const wBank = await request(app)
      .post('/api/v1/wallets')
      .set('Cookie', cookieHeaderFromMap(userA.cookies))
      .set('X-CSRF-Token', userA.csrf)
      .send({ name: 'Bank', type: 'bank', openingBalancePaise: 500000 }); // ₹5,000
    expect(wBank.status).toBe(201);

    const wCash = await request(app)
      .post('/api/v1/wallets')
      .set('Cookie', cookieHeaderFromMap(userA.cookies))
      .set('X-CSRF-Token', userA.csrf)
      .send({ name: 'Cash', type: 'cash', openingBalancePaise: 100000 }); // ₹1,000
    expect(wCash.status).toBe(201);

    const bankId = wBank.body.data.wallet.id;
    const cashId = wCash.body.data.wallet.id;

    // Reject fractional paise & negative amount
    const badTx = await request(app)
      .post('/api/v1/transactions')
      .set('Cookie', cookieHeaderFromMap(userA.cookies))
      .set('X-CSRF-Token', userA.csrf)
      .send({ walletId: cashId, type: 'expense', amountPaise: 12.5, categoryId: '665000000000000000000000' });
    expect(badTx.status).toBe(400);

    // Fetch categories
    const catsRes = await request(app)
      .get('/api/v1/categories')
      .set('Cookie', cookieHeaderFromMap(userA.cookies));
    const foodCat = catsRes.body.data.categories.find((c: { name: string }) => c.name === 'Food & Dining');
    const salaryCat = catsRes.body.data.categories.find((c: { name: string }) => c.name === 'Salary');

    // Transfer ₹1,000 (100000 paise) from Bank to Cash
    const transferRes = await request(app)
      .post('/api/v1/transfers')
      .set('Cookie', cookieHeaderFromMap(userA.cookies))
      .set('X-CSRF-Token', userA.csrf)
      .set('Idempotency-Key', 'xfer-1')
      .send({ fromWalletId: bankId, toWalletId: cashId, amountPaise: 100000, currency: 'INR' });
    expect(transferRes.status).toBe(201);

    // Idempotent retry of transfer returns 200 without double-moving
    const transferReplay = await request(app)
      .post('/api/v1/transfers')
      .set('Cookie', cookieHeaderFromMap(userA.cookies))
      .set('X-CSRF-Token', userA.csrf)
      .set('Idempotency-Key', 'xfer-1')
      .send({ fromWalletId: bankId, toWalletId: cashId, amountPaise: 100000, currency: 'INR' });
    expect(transferReplay.status).toBe(200);
    expect(transferReplay.body.data.idempotentReplay).toBe(true);

    // Combined balance stays ₹6,000 (600000 paise) and income/expense stay 0!
    const summaryAfterTransfer = await request(app)
      .get('/api/v1/analytics/summary')
      .set('Cookie', cookieHeaderFromMap(userA.cookies));
    expect(summaryAfterTransfer.body.data.totalTrackedBalancePaise).toBe(600000);
    expect(summaryAfterTransfer.body.data.totalIncomePaise).toBe(0);
    expect(summaryAfterTransfer.body.data.totalExpensePaise).toBe(0);

    // User B cannot read or update User A's wallet (IDOR check)
    const idorRead = await request(app)
      .get(`/api/v1/wallets/${bankId}`)
      .set('Cookie', cookieHeaderFromMap(userB.cookies));
    expect(idorRead.status).toBe(404);

    // Create budget + income + expense for User A
    await request(app)
      .post('/api/v1/budgets')
      .set('Cookie', cookieHeaderFromMap(userA.cookies))
      .set('X-CSRF-Token', userA.csrf)
      .send({ categoryId: foodCat.id, period: 'monthly', limitPaise: 50000 }); // ₹500 budget

    await request(app)
      .post('/api/v1/transactions')
      .set('Cookie', cookieHeaderFromMap(userA.cookies))
      .set('X-CSRF-Token', userA.csrf)
      .send({
        walletId: bankId,
        type: 'income',
        amountPaise: 200000,
        currency: 'INR',
        categoryId: salaryCat.id,
        merchant: 'Bonus'
      });

    const expRes = await request(app)
      .post('/api/v1/transactions')
      .set('Cookie', cookieHeaderFromMap(userA.cookies))
      .set('X-CSRF-Token', userA.csrf)
      .set('Idempotency-Key', 'exp-1')
      .send({
        walletId: cashId,
        type: 'expense',
        amountPaise: 45000, // ₹450 = 90% of ₹500 budget -> triggers notification!
        currency: 'INR',
        categoryId: foodCat.id,
        merchant: 'Cafe Aroma'
      });
    expect(expRes.status).toBe(201);
    const txId = expRes.body.data.transaction.id;

    // Check notification created for budget threshold
    const notifRes = await request(app)
      .get('/api/v1/notifications')
      .set('Cookie', cookieHeaderFromMap(userA.cookies));
    expect(notifRes.body.data.notifications.length).toBeGreaterThanOrEqual(1);

    // Reject unsupported sort field
    const badSort = await request(app)
      .get('/api/v1/transactions?sortBy=secretField')
      .set('Cookie', cookieHeaderFromMap(userA.cookies));
    expect(badSort.status).toBe(400);

    // Void transaction -> restores Cash balance and excludes from analytics
    const voidRes = await request(app)
      .post(`/api/v1/transactions/${txId}/void`)
      .set('Cookie', cookieHeaderFromMap(userA.cookies))
      .set('X-CSRF-Token', userA.csrf)
      .send({ reason: 'Entered twice' });
    expect(voidRes.status).toBe(200);
    expect(voidRes.body.data.transaction.status).toBe('voided');

    const summaryAfterVoid = await request(app)
      .get('/api/v1/analytics/summary')
      .set('Cookie', cookieHeaderFromMap(userA.cookies));
    expect(summaryAfterVoid.body.data.totalExpensePaise).toBe(0);
    expect(summaryAfterVoid.body.data.totalIncomePaise).toBe(200000);
  });

  it('handles QR parsing safely, CSV formula escaping, and user-scoped RAG AI insights', async () => {
    const userA = await registerAndLogin('rag@finora.app', 'RAG User');

    // QR parse UPI URI
    const qrValid = await request(app)
      .post('/api/v1/qr/parse')
      .set('Cookie', cookieHeaderFromMap(userA.cookies))
      .set('X-CSRF-Token', userA.csrf)
      .send({ payload: 'upi://pay?pa=cafe@upi&pn=Cafe%20Aroma&am=259.00&cu=INR&tn=Lunch' });
    expect(qrValid.status).toBe(200);
    expect(qrValid.body.data.draft.requestedAmountPaise).toBe(25900);

    // Reject dangerous javascript: URI
    const qrBad = await request(app)
      .post('/api/v1/qr/parse')
      .set('Cookie', cookieHeaderFromMap(userA.cookies))
      .set('X-CSRF-Token', userA.csrf)
      .send({ payload: 'javascript:alert(1)' });
    expect(qrBad.status).toBe(422);

    // CSV formula injection escaping
    expect(escapeCsvCell('=CMD|calc')).toBe("'=CMD|calc");
    expect(escapeCsvCell('+1+1')).toBe("'+1+1");
    expect(escapeCsvCell('@SUM(A1)')).toBe("'@SUM(A1)");

    // RAG AI chat returns grounded structured payload
    const aiRes = await request(app)
      .post('/api/v1/ai/chat')
      .set('Cookie', cookieHeaderFromMap(userA.cookies))
      .set('X-CSRF-Token', userA.csrf)
      .send({ message: 'Where did I spend the most this month and what are my notifications?' });
    expect(aiRes.status).toBe(200);
    expect(aiRes.body.data.response.period.timezone).toBe('Asia/Kolkata');
    expect(Array.isArray(aiRes.body.data.response.personalizedInstructions)).toBe(true);
    expect(Array.isArray(aiRes.body.data.response.moneySolutions)).toBe(true);
  });
});
