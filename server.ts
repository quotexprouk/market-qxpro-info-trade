import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Read Firebase config for ID token verification & public Payment Policy reads (zero IAM needed)
let firebaseProjectId = '';
let firebaseDatabaseId = '';
let firebaseApiKey = '';
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  const raw = fs.readFileSync(cfgPath, 'utf8');
  const parsed = JSON.parse(raw) as {
    projectId?: string;
    firestoreDatabaseId?: string;
    apiKey?: string;
  };
  firebaseProjectId = typeof parsed.projectId === 'string' ? parsed.projectId.trim() : '';
  firebaseDatabaseId =
    typeof parsed.firestoreDatabaseId === 'string' ? parsed.firestoreDatabaseId.trim() : '';
  firebaseApiKey = typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '';
} catch {
  firebaseProjectId = '';
  firebaseDatabaseId = '';
  firebaseApiKey = '';
}

interface LivePaymentPolicy {
  binancePayId: string;
  autoVerifyEnabled: boolean;
  pollIntervalSec: number;
  orderExpiryMinutes: number;
  minDepositAmount: number;
  maxDepositAmount: number;
  minWithdrawalAmount: number;
  maxWithdrawalAmount: number;
  withdrawalFeePercent: number;
  depositsEnabled: boolean;
  withdrawalsEnabled: boolean;
  binancePayEnabled: boolean;
  maintenanceMode: boolean;
  paymentNotice: string;
  updatedAtMs: number;
}

const DEFAULT_SERVER_PAYMENT_POLICY: LivePaymentPolicy = {
  binancePayId: '',
  autoVerifyEnabled: true,
  pollIntervalSec: 6,
  orderExpiryMinutes: 180,
  minDepositAmount: 10,
  maxDepositAmount: 50000,
  minWithdrawalAmount: 10,
  maxWithdrawalAmount: 100000,
  withdrawalFeePercent: 10,
  depositsEnabled: true,
  withdrawalsEnabled: true,
  binancePayEnabled: true,
  maintenanceMode: false,
  paymentNotice: '',
  updatedAtMs: 0,
};

let cachedPaymentPolicy: { data: LivePaymentPolicy; expiresAtMs: number } | null = null;
const PAYMENT_POLICY_CACHE_TTL_MS = 5000;

function readFsString(fields: Record<string, unknown>, key: string): string {
  const entry = fields[key] as { stringValue?: unknown } | undefined;
  return typeof entry?.stringValue === 'string' ? entry.stringValue.trim() : '';
}

function readFsBool(fields: Record<string, unknown>, key: string, fallback: boolean): boolean {
  const entry = fields[key] as { booleanValue?: unknown } | undefined;
  return typeof entry?.booleanValue === 'boolean' ? entry.booleanValue : fallback;
}

function readFsNumber(
  fields: Record<string, unknown>,
  key: string,
  fallback: number,
  min: number,
  max: number
): number {
  const entry = fields[key] as { integerValue?: unknown; doubleValue?: unknown } | undefined;
  const raw =
    entry?.doubleValue !== undefined
      ? Number(entry.doubleValue)
      : entry?.integerValue !== undefined
      ? Number(entry.integerValue)
      : NaN;
  if (!Number.isFinite(raw)) return fallback;
  return Math.min(max, Math.max(min, raw));
}

async function getLivePaymentPolicy(): Promise<LivePaymentPolicy> {
  const now = Date.now();
  if (cachedPaymentPolicy && now < cachedPaymentPolicy.expiresAtMs) {
    return cachedPaymentPolicy.data;
  }
  if (!firebaseProjectId || !firebaseDatabaseId || !firebaseApiKey) {
    return DEFAULT_SERVER_PAYMENT_POLICY;
  }
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      firebaseProjectId
    )}/databases/${encodeURIComponent(
      firebaseDatabaseId
    )}/documents/paymentPolicies/global?key=${encodeURIComponent(firebaseApiKey)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(url, { signal: controller.signal }).finally(() => clearTimeout(timer));
    if (res.status === 404) {
      cachedPaymentPolicy = {
        data: DEFAULT_SERVER_PAYMENT_POLICY,
        expiresAtMs: now + PAYMENT_POLICY_CACHE_TTL_MS,
      };
      return DEFAULT_SERVER_PAYMENT_POLICY;
    }
    if (!res.ok) {
      return cachedPaymentPolicy?.data ?? DEFAULT_SERVER_PAYMENT_POLICY;
    }
    const json = (await res.json()) as { fields?: Record<string, unknown> };
    const fields = json.fields && typeof json.fields === 'object' ? json.fields : {};
    const minDepositAmount = readFsNumber(fields, 'minDepositAmount', 10, 1, 100000);
    const maxDepositAmount = readFsNumber(
      fields,
      'maxDepositAmount',
      50000,
      minDepositAmount,
      1000000
    );
    const minWithdrawalAmount = readFsNumber(fields, 'minWithdrawalAmount', 10, 1, 100000);
    const maxWithdrawalAmount = readFsNumber(
      fields,
      'maxWithdrawalAmount',
      100000,
      minWithdrawalAmount,
      1000000
    );
    const parsed: LivePaymentPolicy = {
      binancePayId: readFsString(fields, 'binancePayId').slice(0, 64),
      autoVerifyEnabled: readFsBool(fields, 'autoVerifyEnabled', true),
      pollIntervalSec: Math.round(readFsNumber(fields, 'pollIntervalSec', 6, 4, 60)),
      orderExpiryMinutes: Math.round(readFsNumber(fields, 'orderExpiryMinutes', 180, 15, 360)),
      minDepositAmount,
      maxDepositAmount,
      minWithdrawalAmount,
      maxWithdrawalAmount,
      withdrawalFeePercent: Number(
        readFsNumber(fields, 'withdrawalFeePercent', 10, 0, 50).toFixed(2)
      ),
      depositsEnabled: readFsBool(fields, 'depositsEnabled', true),
      withdrawalsEnabled: readFsBool(fields, 'withdrawalsEnabled', true),
      binancePayEnabled: readFsBool(fields, 'binancePayEnabled', true),
      maintenanceMode: readFsBool(fields, 'maintenanceMode', false),
      paymentNotice: readFsString(fields, 'paymentNotice').slice(0, 400),
      updatedAtMs: readFsNumber(fields, 'updatedAtMs', 0, 0, 9_000_000_000_000),
    };
    cachedPaymentPolicy = { data: parsed, expiresAtMs: now + PAYMENT_POLICY_CACHE_TTL_MS };
    return parsed;
  } catch {
    return cachedPaymentPolicy?.data ?? DEFAULT_SERVER_PAYMENT_POLICY;
  }
}

interface JwkEntry {
  kid: string;
  kty: string;
  alg?: string;
  n: string;
  e: string;
}

interface CachedJwks {
  keys: Map<string, crypto.KeyObject>;
  expiresAtMs: number;
}

let cachedJwks: CachedJwks | null = null;

async function getGoogleJwks(): Promise<Map<string, crypto.KeyObject>> {
  const now = Date.now();
  if (cachedJwks && now < cachedJwks.expiresAtMs) {
    return cachedJwks.keys;
  }
  const res = await fetch(
    'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
  );
  if (!res.ok) {
    throw new Error('Failed to fetch Firebase token signing keys');
  }
  const data = (await res.json()) as { keys?: JwkEntry[] };
  const keysMap = new Map<string, crypto.KeyObject>();
  if (Array.isArray(data.keys)) {
    for (const jwk of data.keys) {
      if (jwk && typeof jwk.kid === 'string' && jwk.kty === 'RSA') {
        const keyObj = crypto.createPublicKey({
          key: jwk as unknown as crypto.JsonWebKey,
          format: 'jwk',
        });
        keysMap.set(jwk.kid, keyObj);
      }
    }
  }
  const cc = res.headers.get('cache-control') || '';
  const maxAgeMatch = cc.match(/max-age=(\d+)/i);
  const ttlMs = maxAgeMatch ? Math.max(60, Number(maxAgeMatch[1])) * 1000 : 3600 * 1000;
  cachedJwks = { keys: keysMap, expiresAtMs: now + ttlMs };
  return keysMap;
}

function base64UrlDecode(str: string): Buffer {
  const normalized = str.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  return Buffer.from(padded, 'base64');
}

interface VerifiedFirebaseToken {
  uid: string;
  email?: string;
  emailVerified: boolean;
}

async function verifyFirebaseIdToken(token: string): Promise<VerifiedFirebaseToken | null> {
  if (!firebaseProjectId) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const header = JSON.parse(base64UrlDecode(parts[0]).toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
      return null;
    }

    const payload = JSON.parse(base64UrlDecode(parts[1]).toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
    };

    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.aud !== firebaseProjectId) return null;
    if (payload.iss !== `https://securetoken.google.com/${firebaseProjectId}`) return null;
    if (typeof payload.sub !== 'string' || payload.sub.length < 1 || payload.sub.length > 128) {
      return null;
    }
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
    if (typeof payload.iat !== 'number' || payload.iat > nowSec + 120) return null;

    const keys = await getGoogleJwks();
    const keyObj = keys.get(header.kid);
    if (!keyObj) return null;

    const signingInput = Buffer.from(`${parts[0]}.${parts[1]}`, 'utf8');
    const signature = base64UrlDecode(parts[2]);
    const valid = crypto.verify('RSA-SHA256', signingInput, keyObj, signature);
    if (!valid) return null;

    return {
      uid: payload.sub,
      email: typeof payload.email === 'string' ? payload.email : undefined,
      emailVerified: Boolean(payload.email_verified),
    };
  } catch {
    return null;
  }
}

function sanitizePublicQrUrl(raw: string | undefined): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/assets/') && !trimmed.includes('..')) {
    return trimmed;
  }
  try {
    const u = new URL(trimmed);
    if (u.protocol === 'https:') {
      return u.toString();
    }
  } catch {
    // Invalid URL ignored
  }
  return '';
}

function getBinanceConfig() {
  const apiKey = (process.env.BINANCE_API_KEY || '').trim();
  const apiSecret = (process.env.BINANCE_API_SECRET || '').trim();
  const payId = (process.env.BINANCE_PAY_ID || '').trim().slice(0, 64);
  const qrUrl = sanitizePublicQrUrl(process.env.BINANCE_PAY_QR_URL);
  return {
    configured: Boolean(apiKey && apiSecret),
    apiKey,
    apiSecret,
    payId,
    qrUrl,
  };
}

interface BinancePayTransaction {
  orderType?: string;
  transactionId?: string;
  transactionTime?: number;
  amount?: string | number;
  currency?: string;
  fundsDetail?: Array<{ currency?: string; amount?: string | number }>;
  payerInfo?: { name?: string; type?: string };
}

interface BinancePayApiResponse {
  code?: string;
  message?: string;
  data?: BinancePayTransaction[];
  success?: boolean;
  msg?: string;
}

// Tracks matched txIds on the server to prevent double-crediting across requests
const consumedTxIds = new Map<string, number>();
// Simple per-UID rate limit map to respect Binance API limits
const lastVerifyByUid = new Map<string, number>();

const ALLOWED_CURRENCIES = new Set(['USDT', 'USDC', 'BUSD']);
const ORDER_ID_RE = /^[a-zA-Z0-9_-]{4,32}$/;
const FOUR_HOURS_MS = 4 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function pruneInMemoryMaps() {
  const now = Date.now();
  for (const [txId, ts] of consumedTxIds.entries()) {
    if (now - ts > DAY_MS) consumedTxIds.delete(txId);
  }
  for (const [uid, ts] of lastVerifyByUid.entries()) {
    if (now - ts > 60 * 1000) lastVerifyByUid.delete(uid);
  }
}

async function fetchBinancePayHistory(
  apiKey: string,
  apiSecret: string,
  startTimeMs: number
): Promise<{ ok: true; transactions: BinancePayTransaction[] } | { ok: false; error: string }> {
  const timestamp = Date.now();
  const safeStartTime = Math.max(timestamp - 7 * DAY_MS, Math.floor(startTimeMs));
  const queryParams = new URLSearchParams({
    startTime: String(safeStartTime),
    limit: '100',
    recvWindow: '10000',
    timestamp: String(timestamp),
  });
  const queryString = queryParams.toString();
  const signature = crypto
    .createHmac('sha256', apiSecret)
    .update(queryString)
    .digest('hex');

  const url = `https://api.binance.com/sapi/v1/pay/transactions?${queryString}&signature=${signature}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);

  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        'X-MBX-APIKEY': apiKey,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    const text = await res.text();
    let json: BinancePayApiResponse = {};
    try {
      json = JSON.parse(text) as BinancePayApiResponse;
    } catch {
      return { ok: false, error: 'Invalid response from Binance API.' };
    }

    if (!res.ok) {
      const apiMsg =
        typeof json.msg === 'string' && json.msg
          ? json.msg
          : typeof json.message === 'string' && json.message
          ? json.message
          : `HTTP ${res.status}`;
      return { ok: false, error: apiMsg.slice(0, 180) };
    }

    if (json.code && json.code !== '000000') {
      const apiMsg = json.message || json.msg || `Binance error ${json.code}`;
      return { ok: false, error: String(apiMsg).slice(0, 180) };
    }

    const list = Array.isArray(json.data) ? json.data : [];
    return { ok: true, transactions: list };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Network error contacting Binance.';
    return { ok: false, error: message.slice(0, 180) };
  } finally {
    clearTimeout(timer);
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  // Authoritative UTC clock endpoint for exact global candlestick & price synchronization
  app.get('/api/time', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json({
      serverUtcMs: Date.now(),
    });
  });

  // Real client IP endpoint for trade history table
  app.get('/api/client-ip', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const forwarded = req.headers['x-forwarded-for'];
    const rawIp =
      typeof forwarded === 'string'
        ? forwarded.split(',')[0].trim()
        : Array.isArray(forwarded) && forwarded.length > 0
        ? String(forwarded[0]).split(',')[0].trim()
        : req.ip || req.socket.remoteAddress || '';
    const cleanIp = rawIp.replace(/^::ffff:/, '').slice(0, 64);
    res.json({ ip: cleanIp || '' });
  });

  // Public live Payment Policy endpoint synced with Firestore paymentPolicies/global
  app.get('/api/payment-policy', async (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const policy = await getLivePaymentPolicy();
    res.json(policy);
  });

  // Public non-secret display config for the Complete Payment screen
  app.get('/api/binance/config', async (_req: Request, res: Response) => {
    const cfg = getBinanceConfig();
    const policy = await getLivePaymentPolicy();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      configured: cfg.configured,
      payId: policy.binancePayId || cfg.payId,
      qrUrl: cfg.qrUrl,
      pollIntervalMs: Math.max(4000, policy.pollIntervalSec * 1000),
      minDepositAmount: policy.minDepositAmount,
      maxDepositAmount: policy.maxDepositAmount,
      minWithdrawalAmount: policy.minWithdrawalAmount,
      maxWithdrawalAmount: policy.maxWithdrawalAmount,
      withdrawalFeePercent: policy.withdrawalFeePercent,
      depositsEnabled: policy.depositsEnabled,
      withdrawalsEnabled: policy.withdrawalsEnabled,
      binancePayEnabled: policy.binancePayEnabled,
      maintenanceMode: policy.maintenanceMode,
      autoVerifyEnabled: policy.autoVerifyEnabled,
      orderExpiryMinutes: policy.orderExpiryMinutes,
    });
  });

  // Server-side Binance Pay exact-amount deposit verifier
  app.post('/api/binance/verify-deposit', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    pruneInMemoryMaps();

    const cfg = getBinanceConfig();
    if (!cfg.configured) {
      res.json({
        status: 'unconfigured',
        configured: false,
        matched: false,
        message: 'Binance API keys are not set on the server yet.',
      });
      return;
    }

    // Authenticate caller using Firebase Auth ID token
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      res.status(401).json({
        status: 'error',
        matched: false,
        message: 'Please sign in to verify your deposit automatically.',
      });
      return;
    }

    const verifiedUser = await verifyFirebaseIdToken(token);
    if (!verifiedUser) {
      res.status(401).json({
        status: 'error',
        matched: false,
        message: 'Session verification failed. Please sign in again.',
      });
      return;
    }

    // Validate request body strictly
    const body = (req.body || {}) as Record<string, unknown>;
    const orderId = typeof body.orderId === 'string' ? body.orderId.trim() : '';
    const expectedAmount = Number(body.expectedAmount);
    const createdAtMs = Number(body.createdAtMs);
    const currencyRaw = typeof body.currency === 'string' ? body.currency.trim().toUpperCase() : 'USDT';
    const excludeRaw = Array.isArray(body.excludeTxIds) ? body.excludeTxIds : [];

    const livePolicy = await getLivePaymentPolicy();
    if (livePolicy.maintenanceMode || !livePolicy.depositsEnabled || !livePolicy.binancePayEnabled) {
      res.status(403).json({
        status: 'error',
        matched: false,
        policyBlocked: true,
        message: livePolicy.maintenanceMode
          ? 'Payments are temporarily under maintenance.'
          : 'Binance Pay deposits are currently disabled by Payment Policy.',
      });
      return;
    }

    if (!ORDER_ID_RE.test(orderId)) {
      res.status(400).json({ status: 'error', matched: false, message: 'Invalid order ID.' });
      return;
    }
    if (
      !Number.isFinite(expectedAmount) ||
      expectedAmount < livePolicy.minDepositAmount ||
      expectedAmount > livePolicy.maxDepositAmount
    ) {
      res.status(400).json({
        status: 'error',
        matched: false,
        policyBlocked: true,
        message: `Deposit amount must be between $${livePolicy.minDepositAmount.toFixed(
          2
        )} and $${livePolicy.maxDepositAmount.toFixed(2)}.`,
      });
      return;
    }
    const now = Date.now();
    const policyWindowMs = Math.max(15, livePolicy.orderExpiryMinutes) * 60 * 1000 + 30 * 60 * 1000;
    const maxWindowMs = Math.max(FOUR_HOURS_MS, policyWindowMs);
    if (
      !Number.isFinite(createdAtMs) ||
      createdAtMs > now + 2 * 60 * 1000 ||
      now - createdAtMs > maxWindowMs
    ) {
      res.status(400).json({
        status: 'error',
        matched: false,
        message: 'Order window expired. Please start a new deposit order.',
      });
      return;
    }
    if (!ALLOWED_CURRENCIES.has(currencyRaw)) {
      res.status(400).json({ status: 'error', matched: false, message: 'Unsupported asset.' });
      return;
    }

    // Per-user cooldown to stay well within Binance rate limits
    const lastCheck = lastVerifyByUid.get(verifiedUser.uid) || 0;
    if (now - lastCheck < 3500) {
      res.json({
        status: 'pending',
        configured: true,
        matched: false,
        throttled: true,
      });
      return;
    }
    lastVerifyByUid.set(verifiedUser.uid, now);

    const excludeSet = new Set<string>();
    for (const item of excludeRaw.slice(0, 100)) {
      if (typeof item === 'string' && item.trim() && item.length <= 128) {
        excludeSet.add(item.trim());
      }
    }

    // Query Binance Pay incoming history starting 60s before order creation
    const result = await fetchBinancePayHistory(
      cfg.apiKey,
      cfg.apiSecret,
      createdAtMs - 60 * 1000
    );

    if (!result.ok) {
      res.status(502).json({
        status: 'error',
        configured: true,
        matched: false,
        message: result.error,
      });
      return;
    }

    // Atomically claim matched TxID hash in Firestore via server REQUEST_TIME so restarts/publishes/other users can never reuse it
    const claimTxAtomic = async (
      txId: string,
      amt: number
    ): Promise<'claimed' | 'duplicate' | 'error'> => {
      if (!firebaseProjectId || !firebaseDatabaseId) {
        return 'claimed';
      }
      const txHash = crypto.createHash('sha256').update(txId).digest('hex');
      const docName = `projects/${firebaseProjectId}/databases/${firebaseDatabaseId}/documents/consumedDeposits/${txHash}`;
      const commitBase = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        firebaseProjectId
      )}/databases/${encodeURIComponent(firebaseDatabaseId)}/documents:commit`;
      const commitUrl = firebaseApiKey
        ? `${commitBase}?key=${encodeURIComponent(firebaseApiKey)}`
        : commitBase;

      try {
        const fsRes = await fetch(commitUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            writes: [
              {
                update: {
                  name: docName,
                  fields: {
                    txHash: { stringValue: txHash },
                    ownerUid: { stringValue: verifiedUser.uid },
                    orderId: { stringValue: orderId.slice(0, 64) },
                    amount: { doubleValue: Number(amt.toFixed(6)) },
                    currency: { stringValue: currencyRaw },
                    createdAtMs: { integerValue: String(now) },
                  },
                },
                currentDocument: { exists: false },
                updateTransforms: [
                  {
                    fieldPath: 'createdAt',
                    setToServerValue: 'REQUEST_TIME',
                  },
                ],
              },
            ],
          }),
        });
        if (fsRes.ok) return 'claimed';
        if (fsRes.status === 409) return 'duplicate';
        const errBody = await fsRes.text().catch(() => '');
        if (errBody.includes('ALREADY_EXISTS') || errBody.includes('already exists')) {
          return 'duplicate';
        }
        return 'error';
      } catch {
        return 'error';
      }
    };

    // Look for exact incoming amount match after order creation timestamp
    const windowStartMs = createdAtMs - 15 * 1000;
    let matchedTx: BinancePayTransaction | null = null;
    let matchedTxId = '';
    let matchedAmount = 0;

    for (const tx of result.transactions) {
      const txId = typeof tx.transactionId === 'string' ? tx.transactionId.trim() : '';
      if (!txId || consumedTxIds.has(txId) || excludeSet.has(txId)) continue;

      const txTime = Number(tx.transactionTime);
      if (!Number.isFinite(txTime) || txTime < windowStartMs) continue;

      const txAmount = Number(tx.amount);
      if (!Number.isFinite(txAmount) || txAmount <= 0) continue;

      const txCurrency = typeof tx.currency === 'string' ? tx.currency.trim().toUpperCase() : '';
      if (txCurrency !== currencyRaw) continue;

      // Exact amount match (allow tiny float rounding tolerance < 0.005)
      if (Math.abs(txAmount - expectedAmount) < 0.005) {
        const claimStatus = await claimTxAtomic(txId, txAmount);
        if (claimStatus === 'duplicate') {
          consumedTxIds.set(txId, now);
          continue;
        }
        if (claimStatus === 'error') {
          res.status(503).json({
            status: 'error',
            configured: true,
            matched: false,
            message: 'Unable to record payment confirmation right now. Please retry shortly.',
          });
          return;
        }
        matchedTx = tx;
        matchedTxId = txId;
        matchedAmount = txAmount;
        break;
      }
    }

    if (!matchedTx || !matchedTxId) {
      res.json({
        status: 'pending',
        configured: true,
        matched: false,
      });
      return;
    }

    consumedTxIds.set(matchedTxId, now);
    res.json({
      status: 'paid',
      configured: true,
      matched: true,
      orderId,
      txId: matchedTxId,
      paidAmount: matchedAmount,
      currency: currencyRaw,
      transactionTime: Number(matchedTx.transactionTime) || now,
    });
  });

  if (!isProduction) {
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
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup error:', err);
  process.exit(1);
});
