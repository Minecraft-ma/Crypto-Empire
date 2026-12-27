import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response } from 'express';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const SAT_VALUE_EUR = 0.0001;
const SAT_WITHDRAW_MIN = 50_000;

// Official Google AdMob test unit IDs are used ONLY when live env vars are unset
const ADMOB_APP_ID = process.env.ADMOB_APP_ID?.trim() || 'ca-app-pub-3940256099942544~3347511713';
const ADMOB_REWARDED_UNIT_ID =
  process.env.ADMOB_REWARDED_UNIT_ID?.trim() || 'ca-app-pub-3940256099942544/5224354917';
const ADMOB_INTERSTITIAL_UNIT_ID =
  process.env.ADMOB_INTERSTITIAL_UNIT_ID?.trim() || 'ca-app-pub-3940256099942544/1033173712';
const ADMOB_LIVE = Boolean(
  process.env.ADMOB_APP_ID?.trim() &&
    process.env.ADMOB_REWARDED_UNIT_ID?.trim() &&
    !process.env.ADMOB_REWARDED_UNIT_ID.includes('3940256099942544')
);
const PAYOUTS_LIVE = Boolean(process.env.PAYOUT_PROVIDER_API_KEY?.trim());
const BILLING_LIVE = Boolean(
  process.env.GOOGLE_PLAY_PACKAGE_NAME?.trim() &&
    process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON?.trim()
);

// Cached Google AdMob SSV verifier keys
interface AdMobKey {
  keyId: number;
  pem: string;
}
let admobKeysCache: { keys: AdMobKey[]; expiresAt: number } = { keys: [], expiresAt: 0 };
const seenSsvTransactions = new Map<string, number>();
const MAX_SEEN_SSV = 5000;

// Simple bounded in-memory rate limiter per IP for API endpoints
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(ip: string, limit: number = 60, windowMs: number = 60_000): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(ip);
  if (!entry || now >= entry.resetAt) {
    if (rateBuckets.size > 10_000) {
      rateBuckets.clear();
    }
    rateBuckets.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= limit) return false;
  entry.count += 1;
  return true;
}

async function getAdMobVerifierKeys(): Promise<AdMobKey[]> {
  const now = Date.now();
  if (admobKeysCache.keys.length > 0 && now < admobKeysCache.expiresAt) {
    return admobKeysCache.keys;
  }
  const resp = await fetch('https://www.gstatic.com/admob/reward/verifier-keys.json', {
    signal: AbortSignal.timeout(5000),
  });
  if (!resp.ok) {
    throw new Error(`Failed to fetch AdMob verifier keys (${resp.status})`);
  }
  const json = (await resp.json()) as { keys?: Array<{ keyId: number; pem: string }> };
  const keys = Array.isArray(json.keys)
    ? json.keys.filter((k) => typeof k.keyId === 'number' && typeof k.pem === 'string')
    : [];
  admobKeysCache = { keys, expiresAt: now + 6 * 3600 * 1000 };
  return keys;
}

function recordSsvTransaction(txId: string): boolean {
  if (seenSsvTransactions.has(txId)) return false;
  if (seenSsvTransactions.size >= MAX_SEEN_SSV) {
    const oldestKey = seenSsvTransactions.keys().next().value;
    if (oldestKey) seenSsvTransactions.delete(oldestKey);
  }
  seenSsvTransactions.set(txId, Date.now());
  return true;
}

function verifyBase64UrlSignature(message: string, signature: string, pem: string): boolean {
  const normalized = signature.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const sigBuf = Buffer.from(padded, 'base64');
  const verifier = crypto.createVerify('SHA256');
  verifier.update(message);
  verifier.end();
  return verifier.verify(pem, sigBuf);
}

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));

// Security headers (no X-Frame-Options so AI Studio preview iframe continues to work)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Rate limit /api/* routes
app.use('/api', (req: Request, res: Response, next) => {
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(ip, 120, 60_000)) {
    res.status(429).json({ error: 'Too many requests. Please slow down.' });
    return;
  }
  next();
});

// Health & readiness probe
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    service: 'crypto-empire',
    environment: IS_PROD ? 'production' : 'development',
    uptimeSec: Math.round(process.uptime()),
    integrations: {
      admobLive: ADMOB_LIVE,
      ssvEnabled: true,
      billingLive: BILLING_LIVE,
      payoutsLive: PAYOUTS_LIVE,
    },
  });
});

// Public non-secret runtime configuration
app.get('/api/config', (_req: Request, res: Response) => {
  res.json({
    admobAppId: ADMOB_APP_ID,
    admobRewardedUnitId: ADMOB_REWARDED_UNIT_ID,
    admobInterstitialUnitId: ADMOB_INTERSTITIAL_UNIT_ID,
    admobMode: ADMOB_LIVE ? 'LIVE' : 'TEST_UNITS',
    minWithdrawSat: SAT_WITHDRAW_MIN,
    satValueEur: SAT_VALUE_EUR,
    payoutsLive: PAYOUTS_LIVE,
    billingLive: BILLING_LIVE,
    ssvEnabled: true,
  });
});

// Google AdMob Server-Side Verification (SSV) callback
app.get('/api/admob/ssv', async (req: Request, res: Response) => {
  try {
    const rawUrl = req.originalUrl;
    const queryIdx = rawUrl.indexOf('?');
    if (queryIdx === -1) {
      res.status(400).json({ error: 'Missing query parameters.' });
      return;
    }
    const rawQuery = rawUrl.slice(queryIdx + 1);
    const sigMarker = '&signature=';
    const sigIdx = rawQuery.indexOf(sigMarker);
    if (sigIdx === -1) {
      res.status(400).json({ error: 'Missing AdMob signature parameter.' });
      return;
    }

    const messageToVerify = rawQuery.slice(0, sigIdx);
    const signature = typeof req.query.signature === 'string' ? req.query.signature : '';
    const keyId = Number(req.query.key_id);
    const txId = typeof req.query.transaction_id === 'string' ? req.query.transaction_id : '';

    if (!signature || !Number.isInteger(keyId) || !txId || txId.length > 160) {
      res.status(400).json({ error: 'Invalid SSV callback parameters.' });
      return;
    }

    const keys = await getAdMobVerifierKeys();
    const matched = keys.find((k) => k.keyId === keyId);
    if (!matched) {
      res.status(403).json({ error: 'Unknown AdMob verifier key ID.' });
      return;
    }

    const valid = verifyBase64UrlSignature(messageToVerify, signature, matched.pem);
    if (!valid) {
      res.status(403).json({ error: 'Invalid AdMob SSV signature.' });
      return;
    }

    if (!recordSsvTransaction(txId)) {
      res.status(200).json({ ok: true, duplicate: true });
      return;
    }

    res.status(200).json({
      ok: true,
      verified: true,
      transactionId: txId,
      rewardAmount: Number(req.query.reward_amount || 0),
    });
  } catch {
    res.status(502).json({ error: 'Unable to verify AdMob callback at this time.' });
  }
});

// Server-side payout quote & eligibility endpoint
app.post('/api/payouts/quote', (req: Request, res: Response) => {
  const body = req.body as { amountSat?: unknown };
  const amountSat = Number(body?.amountSat);
  if (!Number.isInteger(amountSat) || amountSat < 0 || amountSat > 10_000_000) {
    res.status(400).json({ error: 'Invalid SAT amount.' });
    return;
  }
  const amountEur = Number((amountSat * SAT_VALUE_EUR).toFixed(4));
  const eligible = amountSat >= SAT_WITHDRAW_MIN;
  res.json({
    amountSat,
    amountEur,
    minWithdrawSat: SAT_WITHDRAW_MIN,
    eligible,
    payoutsLive: PAYOUTS_LIVE,
    nextStatus: PAYOUTS_LIVE ? 'processing' : 'pending_review',
  });
});

// Google Play Billing receipt verification endpoint
app.post('/api/billing/verify', (req: Request, res: Response) => {
  const body = req.body as { productId?: unknown; purchaseToken?: unknown };
  if (
    typeof body?.productId !== 'string' ||
    body.productId.length < 2 ||
    body.productId.length > 64 ||
    !/^[a-zA-Z0-9_.-]+$/.test(body.productId) ||
    typeof body?.purchaseToken !== 'string' ||
    body.purchaseToken.length < 10 ||
    body.purchaseToken.length > 1024
  ) {
    res.status(400).json({ error: 'Invalid receipt payload.' });
    return;
  }

  if (!BILLING_LIVE) {
    res.status(503).json({
      error: 'Google Play Billing server credentials are not configured yet.',
      billingLive: false,
    });
    return;
  }

  // Production hook: exchange GOOGLE_PLAY_SERVICE_ACCOUNT_JSON for OAuth token
  // and verify purchase via androidpublisher.purchases.products.get
  res.status(501).json({
    error: 'Receipt verification integration awaiting Play Console API activation.',
    billingLive: true,
  });
});

// Unknown API routes return clean JSON 404
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API route not found.' });
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(500).send('Production build missing. Run npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Crypto Empire server listening on http://0.0.0.0:${PORT} (${IS_PROD ? 'prod' : 'dev'})`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
