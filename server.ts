import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response } from 'express';
import { computeZbdMsats, validateZbdDestination } from './src/game/zbd.ts';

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
const ZBD_API_BASE_URL = 'https://api.zbdpay.com/v0';
const ZBD_API_KEY = process.env.ZBD_API_KEY?.trim() || '';
const ZBD_LIVE = Boolean(ZBD_API_KEY);
const parsedMsatsPerSat = Number(process.env.ZBD_MSATS_PER_SAT);
const ZBD_MSATS_PER_SAT =
  Number.isFinite(parsedMsatsPerSat) && parsedMsatsPerSat > 0
    ? Math.min(10_000, Math.floor(parsedMsatsPerSat))
    : 1;
const parsedMaxRealSats = Number(process.env.ZBD_MAX_AUTO_PAYOUT_REAL_SATS);
const ZBD_MAX_AUTO_PAYOUT_REAL_SATS =
  Number.isFinite(parsedMaxRealSats) && parsedMaxRealSats > 0
    ? Math.min(1_000_000, Math.floor(parsedMaxRealSats))
    : 5_000;

const PAYOUTS_LIVE = ZBD_LIVE || Boolean(process.env.PAYOUT_PROVIDER_API_KEY?.trim());
const BILLING_LIVE = Boolean(
  process.env.GOOGLE_PLAY_PACKAGE_NAME?.trim() &&
    process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON?.trim()
);

function loadFirebaseProjectId(): string {
  const fromEnv = process.env.FIREBASE_PROJECT_ID?.trim();
  if (fromEnv) return fromEnv;
  try {
    const raw = fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf8');
    const parsed = JSON.parse(raw) as { projectId?: string };
    return typeof parsed.projectId === 'string' ? parsed.projectId.trim() : '';
  } catch {
    return '';
  }
}
const FIREBASE_PROJECT_ID = loadFirebaseProjectId();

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

// Cached Google x509 certificates for verifying Firebase ID tokens without Admin SDK IAM
let firebaseCertsCache: { certs: Record<string, string>; expiresAt: number } = {
  certs: {},
  expiresAt: 0,
};
async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (Object.keys(firebaseCertsCache.certs).length > 0 && now < firebaseCertsCache.expiresAt) {
    return firebaseCertsCache.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
    { signal: AbortSignal.timeout(5000) }
  );
  if (!resp.ok) {
    throw new Error(`Failed to fetch Firebase public certs (${resp.status})`);
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = /max-age=(\d+)/i.exec(cacheControl);
  const ttlSec = maxAgeMatch ? Math.min(21_600, Math.max(60, Number(maxAgeMatch[1]))) : 3600;
  const certs = (await resp.json()) as Record<string, string>;
  firebaseCertsCache = { certs, expiresAt: now + ttlSec * 1000 };
  return certs;
}

interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  emailVerified: boolean;
}

function decodeBase64UrlJson(segment: string): Record<string, unknown> | null {
  try {
    const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
    const decoded = Buffer.from(padded, 'base64').toString('utf8');
    const parsed = JSON.parse(decoded);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

async function verifyFirebaseIdToken(authHeader: string | undefined): Promise<VerifiedFirebaseToken | null> {
  if (!FIREBASE_PROJECT_ID || !authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const header = decodeBase64UrlJson(parts[0]);
  const payload = decodeBase64UrlJson(parts[1]);
  if (!header || !payload) return null;
  if (header.alg !== 'RS256' || typeof header.kid !== 'string') return null;

  const certs = await getFirebasePublicCerts();
  const certPem = certs[header.kid];
  if (!certPem) return null;

  const signedContent = `${parts[0]}.${parts[1]}`;
  if (!verifyBase64UrlSignature(signedContent, parts[2], certPem)) return null;

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
  if (
    payload.aud !== FIREBASE_PROJECT_ID ||
    payload.iss !== expectedIssuer ||
    typeof payload.sub !== 'string' ||
    payload.sub.length < 1 ||
    payload.sub.length > 128 ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec ||
    typeof payload.iat !== 'number' ||
    payload.iat > nowSec + 60
  ) {
    return null;
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : '',
    emailVerified: payload.email_verified === true,
  };
}

// Separate tighter rate limiter and idempotency ledger for ZBD payout routes
const zbdRateBuckets = new Map<string, { count: number; resetAt: number }>();
function checkZbdRateLimit(ip: string, limit: number = 10, windowMs: number = 60_000): boolean {
  const now = Date.now();
  const entry = zbdRateBuckets.get(ip);
  if (!entry || now >= entry.resetAt) {
    if (zbdRateBuckets.size > 5_000) zbdRateBuckets.clear();
    zbdRateBuckets.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= limit) return false;
  entry.count += 1;
  return true;
}

const processedZbdKeys = new Map<string, { createdAt: number; response: Record<string, unknown> }>();
const MAX_ZBD_IDEMPOTENCY = 2_000;
function recordZbdIdempotency(key: string, response: Record<string, unknown>): void {
  if (processedZbdKeys.size >= MAX_ZBD_IDEMPOTENCY) {
    const oldest = processedZbdKeys.keys().next().value;
    if (oldest) processedZbdKeys.delete(oldest);
  }
  processedZbdKeys.set(key, { createdAt: Date.now(), response });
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
      zbdLive: ZBD_LIVE,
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
    zbdLive: ZBD_LIVE,
    zbdMsatsPerSat: ZBD_MSATS_PER_SAT,
    zbdMaxRealSats: ZBD_MAX_AUTO_PAYOUT_REAL_SATS,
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
    zbdLive: ZBD_LIVE,
    nextStatus: PAYOUTS_LIVE ? 'processing' : 'pending_review',
  });
});

// ZBD (Zebedee) Bitcoin Lightning payout status (non-secret booleans & public rates only)
app.get('/api/payouts/zbd/status', (_req: Request, res: Response) => {
  res.json({
    provider: 'ZBD',
    configured: ZBD_LIVE,
    mode: ZBD_LIVE ? 'live' : 'pending_review',
    msatsPerInGameSat: ZBD_MSATS_PER_SAT,
    maxAutoPayoutRealSats: ZBD_MAX_AUTO_PAYOUT_REAL_SATS,
    minWithdrawSat: SAT_WITHDRAW_MIN,
  });
});

// ZBD destination validator (strict format check; calls ZBD API lookup only when configured)
app.post('/api/payouts/zbd/validate', async (req: Request, res: Response) => {
  const ip = req.ip || 'unknown';
  if (!checkZbdRateLimit(`val:${ip}`, 20, 60_000)) {
    res.status(429).json({ error: 'Too many validation requests. Please wait a moment.' });
    return;
  }

  const body = req.body as { destination?: unknown };
  if (typeof body?.destination !== 'string') {
    res.status(400).json({ valid: false, error: 'Destination is required.' });
    return;
  }

  const check = validateZbdDestination(body.destination);
  if (!check.valid || !check.kind) {
    res.status(400).json({
      valid: false,
      kind: null,
      normalized: '',
      message: check.hint || 'Invalid ZBD Gamertag or Lightning Address.',
    });
    return;
  }

  if (!ZBD_LIVE) {
    res.json({
      valid: true,
      kind: check.kind,
      normalized: check.normalized,
      remoteVerified: false,
      message: check.hint,
    });
    return;
  }

  try {
    const endpoint =
      check.kind === 'gamertag'
        ? `${ZBD_API_BASE_URL}/user-id/gamertag/${encodeURIComponent(check.normalized)}`
        : `${ZBD_API_BASE_URL}/ln-address/validate/${encodeURIComponent(check.normalized)}`;
    const upstream = await fetch(endpoint, {
      method: 'GET',
      headers: { apikey: ZBD_API_KEY },
      signal: AbortSignal.timeout(7000),
    });
    const json = (await upstream.json().catch(() => null)) as {
      success?: boolean;
      data?: { valid?: boolean; id?: string };
    } | null;

    if (check.kind === 'gamertag') {
      const ok = upstream.ok && Boolean(json?.success && json?.data?.id);
      res.status(ok ? 200 : 400).json({
        valid: ok,
        kind: check.kind,
        normalized: check.normalized,
        remoteVerified: true,
        message: ok
          ? `ZBD Gamertag verified (@${check.normalized})`
          : 'ZBD Gamertag not found on Zebedee.',
      });
      return;
    }

    const ok = upstream.ok && Boolean(json?.success && json?.data?.valid !== false);
    res.status(ok ? 200 : 400).json({
      valid: ok,
      kind: check.kind,
      normalized: check.normalized,
      remoteVerified: true,
      message: ok
        ? `Lightning Address verified (${check.normalized})`
        : 'Lightning Address could not be verified.',
    });
  } catch {
    res.status(502).json({
      valid: false,
      kind: check.kind,
      normalized: check.normalized,
      remoteVerified: false,
      message: 'Unable to reach ZBD verification service right now.',
    });
  }
});

// ZBD server-side Lightning payout route (strictly authenticated + capped + idempotent)
app.post('/api/payouts/zbd/send', async (req: Request, res: Response) => {
  const ip = req.ip || 'unknown';
  if (!checkZbdRateLimit(`send:${ip}`, 6, 60_000)) {
    res.status(429).json({ error: 'Too many payout attempts. Please wait a minute.' });
    return;
  }

  if (!ZBD_LIVE) {
    res.status(503).json({
      error: 'ZBD server credentials (ZBD_API_KEY) are not configured yet.',
      zbdLive: false,
    });
    return;
  }

  let verifiedUser: VerifiedFirebaseToken | null = null;
  try {
    verifiedUser = await verifyFirebaseIdToken(req.headers.authorization);
  } catch {
    res.status(503).json({ error: 'Authentication verification service temporarily unavailable.' });
    return;
  }
  if (!verifiedUser || !verifiedUser.emailVerified) {
    res.status(401).json({ error: 'Verified Google account sign-in is required for ZBD payouts.' });
    return;
  }

  const body = req.body as {
    destination?: unknown;
    amountSat?: unknown;
    idempotencyKey?: unknown;
  };
  if (typeof body?.destination !== 'string') {
    res.status(400).json({ error: 'Missing ZBD destination.' });
    return;
  }
  const dest = validateZbdDestination(body.destination);
  if (!dest.valid || !dest.kind) {
    res.status(400).json({ error: dest.hint || 'Invalid ZBD destination.' });
    return;
  }

  const amountSat = Number(body?.amountSat);
  if (!Number.isInteger(amountSat) || amountSat < SAT_WITHDRAW_MIN || amountSat > 10_000_000) {
    res.status(400).json({
      error: `Amount must be an integer between ${SAT_WITHDRAW_MIN.toLocaleString()} and 10,000,000 SAT.`,
    });
    return;
  }

  const idempotencyKey = typeof body?.idempotencyKey === 'string' ? body.idempotencyKey.trim() : '';
  if (!/^[a-zA-Z0-9_-]{8,64}$/.test(idempotencyKey)) {
    res.status(400).json({ error: 'Valid idempotencyKey is required.' });
    return;
  }

  const scopedKey = `${verifiedUser.uid}:${idempotencyKey}`;
  const cached = processedZbdKeys.get(scopedKey);
  if (cached) {
    res.status(200).json({ ...cached.response, duplicate: true });
    return;
  }

  const quote = computeZbdMsats(amountSat, ZBD_MSATS_PER_SAT, ZBD_MAX_AUTO_PAYOUT_REAL_SATS);
  if (quote.realSats < 1) {
    res.status(400).json({ error: 'Converted Lightning payout amount is below 1 satoshi.' });
    return;
  }

  try {
    const endpoint =
      dest.kind === 'gamertag'
        ? `${ZBD_API_BASE_URL}/gamertag/send-payment`
        : `${ZBD_API_BASE_URL}/ln-address/send-payment`;
    const payload =
      dest.kind === 'gamertag'
        ? {
            amount: quote.amountMsats,
            gamertag: dest.normalized,
            description: 'Crypto Empire reward payout',
          }
        : {
            amount: quote.amountMsats,
            lnAddress: dest.normalized,
            comment: 'Crypto Empire reward payout',
          };

    const upstream = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: ZBD_API_KEY,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10_000),
    });

    const json = (await upstream.json().catch(() => null)) as {
      success?: boolean;
      message?: string;
      data?: { id?: string; status?: string };
    } | null;

    if (!upstream.ok || !json?.success) {
      res.status(502).json({
        error: 'ZBD payout could not be completed. Your SAT balance was not deducted.',
      });
      return;
    }

    const resultPayload = {
      ok: true,
      provider: 'ZBD',
      kind: dest.kind,
      destination: dest.normalized,
      amountSat,
      amountEur: Number((amountSat * SAT_VALUE_EUR).toFixed(4)),
      realSatsSent: quote.realSats,
      capped: quote.capped,
      transferId: typeof json.data?.id === 'string' ? json.data.id.slice(0, 80) : null,
      status: json.data?.status === 'settled' || json.data?.status === 'completed' ? 'paid' : 'processing',
    };
    recordZbdIdempotency(scopedKey, resultPayload);
    res.status(200).json(resultPayload);
  } catch {
    res.status(502).json({
      error: 'ZBD payment gateway timed out. Please check your ledger before retrying.',
    });
  }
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
