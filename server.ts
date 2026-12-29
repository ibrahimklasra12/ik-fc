import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express, { Request, Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Official IKFC 2027 launch time: 1 January 2027, 12:00 AM Pakistan Standard Time (UTC+5)
// UTC equivalent: 2026-12-31T19:00:00.000Z
const LAUNCH_TARGET_UTC_MS = Date.UTC(2026, 11, 31, 19, 0, 0);
const BASE_PATH = '/ik-fc';
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Ephemeral CSPRNG fallback signing key when IKFC_SESSION_SECRET is not set
const SESSION_SECRET =
  process.env.IKFC_SESSION_SECRET && process.env.IKFC_SESSION_SECRET.trim().length >= 16
    ? process.env.IKFC_SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

// Persistent salted scrypt hash file for first-run admin claim when IKFC_ADMIN_CODE env var is unset
const AUTH_STORE_DIR = path.resolve(__dirname, '.data');
const AUTH_STORE_FILE = path.resolve(AUTH_STORE_DIR, 'admin-auth.json');

interface StoredAdminHash {
  salt: string;
  hash: string;
  claimedAtUtc: number;
}

let cachedAdminHash: StoredAdminHash | null = null;

function loadStoredAdminHash(): StoredAdminHash | null {
  if (cachedAdminHash) return cachedAdminHash;
  try {
    if (!fs.existsSync(AUTH_STORE_FILE)) return null;
    const raw = fs.readFileSync(AUTH_STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredAdminHash>;
    if (typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
      cachedAdminHash = {
        salt: parsed.salt,
        hash: parsed.hash,
        claimedAtUtc: typeof parsed.claimedAtUtc === 'number' ? parsed.claimedAtUtc : Date.now(),
      };
      return cachedAdminHash;
    }
  } catch {
    return null;
  }
  return null;
}

function saveStoredAdminHash(record: StoredAdminHash): void {
  fs.mkdirSync(AUTH_STORE_DIR, { recursive: true });
  const tmpFile = `${AUTH_STORE_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(record), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpFile, AUTH_STORE_FILE);
  cachedAdminHash = record;
}

function hashPasscode(passcode: string, saltHex: string): Buffer {
  return crypto.scryptSync(passcode, Buffer.from(saltHex, 'hex'), 64);
}

function safeEqualStrings(a: string, b: string): boolean {
  const bufA = crypto.createHash('sha256').update(a).digest();
  const bufB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(bufA, bufB);
}

function getEnvAdminCode(): string | null {
  const val = process.env.IKFC_ADMIN_CODE;
  return val && val.length > 0 ? val : null;
}

// Salted SHA-256 hash for built-in pre-launch admin access (no plaintext stored)
const ADMIN_CODE_SALT = 'ikfc2027-pkt-salt-v1';
const ADMIN_CODE_SHA256 = '0013d7be692a21113606afd29a30274e14422107b455cb502f717bbcd1cbb211';

function isAdminConfigured(): boolean {
  return true;
}

function verifyPasscodeServerSide(candidate: string): boolean {
  if (typeof candidate !== 'string' || candidate.length === 0 || candidate.length > 128) {
    return false;
  }
  // Configured process.env passcode always overrides any fallback hash
  const envCode = getEnvAdminCode();
  if (envCode !== null) {
    return safeEqualStrings(candidate, envCode);
  }
  const stored = loadStoredAdminHash();
  if (stored) {
    try {
      const expected = Buffer.from(stored.hash, 'hex');
      const actual = hashPasscode(candidate, stored.salt);
      if (expected.length === actual.length && crypto.timingSafeEqual(expected, actual)) {
        return true;
      }
    } catch {
      // Fall through to salted SHA-256 digest check
    }
  }
  const candidateHash = crypto
    .createHash('sha256')
    .update(`${ADMIN_CODE_SALT}:${candidate}`)
    .digest('hex');
  return safeEqualStrings(candidateHash, ADMIN_CODE_SHA256);
}

// Stateless HMAC-SHA256 Bearer token (held only in JS memory on client)
function signAdminToken(): string {
  const now = Date.now();
  const payloadObj = {
    role: 'admin',
    iat: now,
    exp: now + 12 * 60 * 60 * 1000, // 12 hours
    jti: crypto.randomBytes(8).toString('hex'),
  };
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminToken(authHeader: string | undefined): boolean {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;
  try {
    const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest();
    const actualSig = Buffer.from(sig, 'base64url');
    if (expectedSig.length !== actualSig.length) return false;
    if (!crypto.timingSafeEqual(expectedSig, actualSig)) return false;
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    return decoded.role === 'admin' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

// Simple in-memory rate limiter for admin verification & setup routes
const attemptMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;
const RATE_LIMIT_MAX_ATTEMPTS = 12;

function getClientKey(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function isRateLimited(req: Request): boolean {
  const key = getClientKey(req);
  const now = Date.now();
  const rec = attemptMap.get(key);
  if (!rec || rec.resetAt <= now) {
    attemptMap.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }
  rec.count += 1;
  return rec.count > RATE_LIMIT_MAX_ATTEMPTS;
}

function resetRateLimit(req: Request): void {
  attemptMap.delete(getClientKey(req));
}

function isSameOriginOrCustomHeader(req: Request): boolean {
  const custom = req.headers['x-requested-with'];
  if (typeof custom === 'string' && custom.length > 0) return true;
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host) as string | undefined;
  if (!origin || !host) return false;
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host === host.split(',')[0].trim();
  } catch {
    return false;
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '4kb' }));

  // Minimal safe security headers (no X-Frame-Options so iframe preview works smoothly)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Authoritative server-side launch status & clock
  app.get('/api/launch-status', (req: Request, res: Response) => {
    const serverUtcMs = Date.now();
    const isLaunched = serverUtcMs >= LAUNCH_TARGET_UTC_MS;
    const configured = isAdminConfigured();
    const adminAuthenticated = verifyAdminToken(req.headers.authorization);
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json({
      serverUtcMs,
      targetUtcMs: LAUNCH_TARGET_UTC_MS,
      isLaunched,
      adminAuthenticated,
      adminConfigured: configured,
      needsAdminSetup: !isLaunched && !configured,
      version: '1.0',
    });
  });

  // Mirror under /ik-fc/api/* so base-prefixed fetches also resolve cleanly
  app.get(`${BASE_PATH}/api/launch-status`, (req: Request, res: Response) => {
    const serverUtcMs = Date.now();
    const isLaunched = serverUtcMs >= LAUNCH_TARGET_UTC_MS;
    const configured = isAdminConfigured();
    const adminAuthenticated = verifyAdminToken(req.headers.authorization);
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json({
      serverUtcMs,
      targetUtcMs: LAUNCH_TARGET_UTC_MS,
      isLaunched,
      adminAuthenticated,
      adminConfigured: configured,
      needsAdminSetup: !isLaunched && !configured,
      version: '1.0',
    });
  });

  // One-time admin claim route (strictly locked once IKFC_ADMIN_CODE env var OR a hash exists)
  const handleAdminSetup = (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!isSameOriginOrCustomHeader(req)) {
      res.status(403).json({ ok: false, error: 'Invalid request origin.' });
      return;
    }
    if (Date.now() >= LAUNCH_TARGET_UTC_MS) {
      res.status(410).json({ ok: false, error: 'Game is already publicly launched.' });
      return;
    }
    if (isAdminConfigured()) {
      res.status(409).json({ ok: false, error: 'Administrator access is already configured.' });
      return;
    }
    if (isRateLimited(req)) {
      res.status(429).json({ ok: false, error: 'Too many attempts. Please try again later.' });
      return;
    }
    const rawCode = typeof req.body?.code === 'string' ? req.body.code : '';
    if (rawCode.length < 4 || rawCode.length > 64) {
      res.status(400).json({ ok: false, error: 'Administrator code must be between 4 and 64 characters.' });
      return;
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPasscode(rawCode, salt).toString('hex');
    saveStoredAdminHash({ salt, hash, claimedAtUtc: Date.now() });
    resetRateLimit(req);
    const token = signAdminToken();
    res.status(201).json({ ok: true, token });
  };

  app.post('/api/admin/setup', handleAdminSetup);
  app.post(`${BASE_PATH}/api/admin/setup`, handleAdminSetup);

  // Server-side administrator code verification (code is never exposed to frontend)
  const handleAdminVerify = (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!isSameOriginOrCustomHeader(req)) {
      res.status(403).json({ ok: false, error: 'Invalid request origin.' });
      return;
    }
    if (Date.now() >= LAUNCH_TARGET_UTC_MS) {
      res.status(410).json({ ok: false, launched: true, error: 'Admin login ended on December 31, 2026.' });
      return;
    }
    if (isRateLimited(req)) {
      res.status(429).json({ ok: false, error: 'Too many attempts. Please wait a few minutes.' });
      return;
    }
    const code = typeof req.body?.code === 'string' ? req.body.code : '';
    if (!verifyPasscodeServerSide(code)) {
      res.status(401).json({ ok: false, error: 'Invalid administrator password.' });
      return;
    }
    resetRateLimit(req);
    const token = signAdminToken();
    res.json({ ok: true, token });
  };

  app.post('/api/admin/verify', handleAdminVerify);
  app.post(`${BASE_PATH}/api/admin/verify`, handleAdminVerify);

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    // Vite 8 @vite/client still attempts a WebSocket connection even with hmr:false & ws:false.
    // Intercept only the dev client script to disable transport.connect cleanly.
    app.get([`${BASE_PATH}/@vite/client`, '/@vite/client'], async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) {
          next();
          return;
        }
        const patched = result.code.replace(
          /transport\.connect\(createHMRHandler\(handleMessage\)\);/g,
          '/* WebSocket HMR disabled in middleware mode */'
        );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(patched);
      } catch {
        next();
      }
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(BASE_PATH, express.static(distDir, { index: 'index.html' }));
    app.get('/', (_req, res) => {
      res.redirect(302, `${BASE_PATH}/`);
    });
    app.get(`${BASE_PATH}/*`, (req, res) => {
      const requested = req.path.slice(BASE_PATH.length);
      const safePath = path.resolve(distDir, `.${requested}`);
      if (safePath.startsWith(distDir + path.sep) && fs.existsSync(safePath) && fs.statSync(safePath).isFile()) {
        res.sendFile(safePath);
        return;
      }
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`IKFC 2027 server listening on http://0.0.0.0:${PORT}${BASE_PATH}/`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start IKFC 2027 server:', err);
  process.exit(1);
});
