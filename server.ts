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

  // =========================================================================
  // GLOBAL PLAYER TRACKING & ADMIN ASSISTANT SYSTEM (Persistent JSON Store)
  // =========================================================================
  const TRACKER_STORE_FILE = path.resolve(AUTH_STORE_DIR, 'player-tracker.json');
  const MAX_TRACKED_PLAYERS = 500;
  const MAX_TRACKED_EVENTS = 300;
  const ONLINE_WINDOW_MS = 90 * 1000;

  interface StoredPlayer {
    playerId: string;
    displayName: string;
    firstSeenAt: number;
    lastSeenAt: number;
    sessionsCount: number;
    totalPlaySeconds: number;
    matchesStarted: number;
    matchesCompleted: number;
    goalsScored: number;
    wins: number;
    losses: number;
    draws: number;
    favoriteClub: string;
    favoriteSuperstar: string;
    lastScreen: string;
    lastPhase: string;
    deviceType: string;
    platform: string;
    browser: string;
    language: string;
    timezone: string;
    avgFps?: number;
  }

  interface StoredEvent {
    id: string;
    playerId: string;
    displayName: string;
    type: string;
    label: string;
    clubId?: string;
    superstar?: string;
    screen?: string;
    tsUtc: number;
  }

  interface TrackerStoreData {
    players: Record<string, StoredPlayer>;
    events: StoredEvent[];
  }

  let trackerData: TrackerStoreData = { players: {}, events: [] };
  let trackerDirty = false;

  try {
    if (fs.existsSync(TRACKER_STORE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(TRACKER_STORE_FILE, 'utf8')) as Partial<TrackerStoreData>;
      if (parsed && typeof parsed.players === 'object' && parsed.players) {
        trackerData = {
          players: parsed.players,
          events: Array.isArray(parsed.events) ? parsed.events.slice(-MAX_TRACKED_EVENTS) : [],
        };
      }
    }
  } catch {
    trackerData = { players: {}, events: [] };
  }

  const flushTrackerToDisk = () => {
    if (!trackerDirty) return;
    trackerDirty = false;
    try {
      fs.mkdirSync(AUTH_STORE_DIR, { recursive: true });
      const tmp = `${TRACKER_STORE_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(trackerData), 'utf8');
      fs.renameSync(tmp, TRACKER_STORE_FILE);
    } catch {
      // Keep running in memory if disk write fails
    }
  };
  const trackerFlushTimer = setInterval(flushTrackerToDisk, 8000);
  trackerFlushTimer.unref?.();

  const sanitizeStr = (val: unknown, maxLen: number, fallback = ''): string =>
    typeof val === 'string' ? val.replace(/[\u0000-\u001f]/g, '').trim().slice(0, maxLen) || fallback : fallback;

  const sanitizePlayerId = (val: unknown): string | null => {
    if (typeof val !== 'string') return null;
    const clean = val.trim();
    return /^[a-zA-Z0-9_-]{8,64}$/.test(clean) ? clean : null;
  };

  const trackRateMap = new Map<string, { count: number; resetAt: number }>();
  const isTrackRateLimited = (req: Request): boolean => {
    const key = getClientKey(req);
    const now = Date.now();
    const rec = trackRateMap.get(key);
    if (!rec || rec.resetAt <= now) {
      trackRateMap.set(key, { count: 1, resetAt: now + 60 * 1000 });
      return false;
    }
    rec.count += 1;
    return rec.count > 120;
  };

  const ensurePlayer = (playerId: string, displayName: string, now: number): StoredPlayer => {
    let p = trackerData.players[playerId];
    if (!p) {
      const keys = Object.keys(trackerData.players);
      if (keys.length >= MAX_TRACKED_PLAYERS) {
        let oldestKey = keys[0];
        let oldestTs = trackerData.players[oldestKey].lastSeenAt;
        for (const k of keys) {
          if (trackerData.players[k].lastSeenAt < oldestTs) {
            oldestTs = trackerData.players[k].lastSeenAt;
            oldestKey = k;
          }
        }
        delete trackerData.players[oldestKey];
      }
      p = {
        playerId,
        displayName: displayName || `Player-${playerId.slice(-4).toUpperCase()}`,
        firstSeenAt: now,
        lastSeenAt: now,
        sessionsCount: 0,
        totalPlaySeconds: 0,
        matchesStarted: 0,
        matchesCompleted: 0,
        goalsScored: 0,
        wins: 0,
        losses: 0,
        draws: 0,
        favoriteClub: 'real_madrid',
        favoriteSuperstar: 'ronaldo',
        lastScreen: 'MAIN_MENU',
        lastPhase: 'IDLE',
        deviceType: 'desktop',
        platform: 'Other',
        browser: 'Browser',
        language: 'en',
        timezone: 'UTC',
      };
      trackerData.players[playerId] = p;
    }
    return p;
  };

  const formatPktNow = (ms: number): string => {
    try {
      return new Intl.DateTimeFormat('en-PK', {
        timeZone: 'Asia/Karachi',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }).format(new Date(ms));
    } catch {
      return new Date(ms).toISOString();
    }
  };

  const buildTrackerOverview = () => {
    const now = Date.now();
    const startOfDayUtc = new Date(now).setUTCHours(0, 0, 0, 0);
    const allPlayers = Object.values(trackerData.players).sort((a, b) => b.lastSeenAt - a.lastSeenAt);

    let onlineNow = 0;
    let activeToday = 0;
    let totalSessions = 0;
    let totalMatchesStarted = 0;
    let totalMatchesCompleted = 0;
    let totalGoals = 0;
    let fpsSum = 0;
    let fpsCount = 0;

    const clubMap = new Map<string, number>();
    const starMap = new Map<string, number>();
    const deviceMap = new Map<string, number>();

    const playersView = allPlayers.map((p) => {
      const isOnline = now - p.lastSeenAt <= ONLINE_WINDOW_MS;
      if (isOnline) onlineNow += 1;
      if (p.lastSeenAt >= startOfDayUtc) activeToday += 1;
      totalSessions += p.sessionsCount;
      totalMatchesStarted += p.matchesStarted;
      totalMatchesCompleted += p.matchesCompleted;
      totalGoals += p.goalsScored;
      if (typeof p.avgFps === 'number' && p.avgFps > 0) {
        fpsSum += p.avgFps;
        fpsCount += 1;
      }
      clubMap.set(p.favoriteClub, (clubMap.get(p.favoriteClub) ?? 0) + 1);
      starMap.set(p.favoriteSuperstar, (starMap.get(p.favoriteSuperstar) ?? 0) + 1);
      deviceMap.set(p.deviceType, (deviceMap.get(p.deviceType) ?? 0) + 1);
      return { ...p, isOnline };
    });

    const errorCount = trackerData.events.filter((e) => e.type === 'error').length;
    const perfWarningCount = trackerData.events.filter((e) => e.type === 'perf_warning').length;

    return {
      serverTimeUtc: now,
      serverTimePkt: formatPktNow(now),
      summary: {
        onlineNow,
        activeToday,
        totalPlayers: allPlayers.length,
        totalSessions,
        totalMatchesStarted,
        totalMatchesCompleted,
        totalGoals,
        avgFps: fpsCount > 0 ? Math.round(fpsSum / fpsCount) : null,
        errorCount,
        perfWarningCount,
      },
      clubBreakdown: Array.from(clubMap.entries())
        .map(([clubId, count]) => ({ clubId, count }))
        .sort((a, b) => b.count - a.count),
      superstarBreakdown: Array.from(starMap.entries())
        .map(([superstar, count]) => ({ superstar, count }))
        .sort((a, b) => b.count - a.count),
      deviceBreakdown: Array.from(deviceMap.entries())
        .map(([deviceType, count]) => ({ deviceType, count }))
        .sort((a, b) => b.count - a.count),
      players: playersView,
      recentEvents: [...trackerData.events].reverse().slice(0, 120),
    };
  };

  const handleTrackHeartbeat = (req: Request, res: Response) => {
    if (isTrackRateLimited(req)) {
      res.status(429).json({ ok: false });
      return;
    }
    const playerId = sanitizePlayerId(req.body?.playerId);
    if (!playerId) {
      res.status(400).json({ ok: false, error: 'Invalid playerId.' });
      return;
    }
    const now = Date.now();
    const displayName = sanitizeStr(req.body?.displayName, 32);
    const p = ensurePlayer(playerId, displayName, now);
    if (displayName) p.displayName = displayName;
    p.lastSeenAt = now;
    if (req.body?.isNewSession) p.sessionsCount += 1;
    const delta = Number(req.body?.playSecondsDelta);
    if (Number.isFinite(delta) && delta > 0 && delta <= 120) {
      p.totalPlaySeconds += Math.round(delta);
    }
    const screen = sanitizeStr(req.body?.screen, 32);
    if (screen) p.lastScreen = screen;
    const phase = sanitizeStr(req.body?.phase, 32);
    if (phase) p.lastPhase = phase;
    const clubId = sanitizeStr(req.body?.clubId, 32);
    if (clubId) p.favoriteClub = clubId;
    const superstar = sanitizeStr(req.body?.superstar, 24);
    if (superstar) p.favoriteSuperstar = superstar;
    const deviceType = sanitizeStr(req.body?.deviceType, 16);
    if (deviceType === 'mobile' || deviceType === 'tablet' || deviceType === 'desktop') p.deviceType = deviceType;
    const platform = sanitizeStr(req.body?.platform, 24);
    if (platform) p.platform = platform;
    const browser = sanitizeStr(req.body?.browser, 24);
    if (browser) p.browser = browser;
    const language = sanitizeStr(req.body?.language, 16);
    if (language) p.language = language;
    const timezone = sanitizeStr(req.body?.timezone, 40);
    if (timezone) p.timezone = timezone;
    const avgFps = Number(req.body?.avgFps);
    if (Number.isFinite(avgFps) && avgFps > 0 && avgFps <= 240) {
      p.avgFps = Math.round(avgFps);
    }
    trackerDirty = true;
    res.json({ ok: true });
  };

  const ALLOWED_EVENT_TYPES = new Set([
    'session_start',
    'screen_view',
    'match_start',
    'goal_scored',
    'match_complete',
    'perf_warning',
    'error',
  ]);

  const handleTrackEvent = (req: Request, res: Response) => {
    if (isTrackRateLimited(req)) {
      res.status(429).json({ ok: false });
      return;
    }
    const playerId = sanitizePlayerId(req.body?.playerId);
    const type = sanitizeStr(req.body?.type, 28);
    if (!playerId || !ALLOWED_EVENT_TYPES.has(type)) {
      res.status(400).json({ ok: false });
      return;
    }
    const now = Date.now();
    const displayName = sanitizeStr(req.body?.displayName, 32);
    const p = ensurePlayer(playerId, displayName, now);
    if (displayName) p.displayName = displayName;
    p.lastSeenAt = now;

    const clubId = sanitizeStr(req.body?.clubId, 32);
    const superstar = sanitizeStr(req.body?.superstar, 24);
    const screen = sanitizeStr(req.body?.screen, 32);
    const label = sanitizeStr(req.body?.label, 140, type);
    if (clubId) p.favoriteClub = clubId;
    if (superstar) p.favoriteSuperstar = superstar;
    if (screen) p.lastScreen = screen;

    if (type === 'match_start') p.matchesStarted += 1;
    if (type === 'goal_scored') p.goalsScored += 1;
    if (type === 'match_complete') {
      p.matchesCompleted += 1;
      const result = req.body?.meta?.result;
      if (result === 'win') p.wins += 1;
      else if (result === 'loss') p.losses += 1;
      else if (result === 'draw') p.draws += 1;
    }

    const rawTs = Number(req.body?.tsUtc);
    const tsUtc = Number.isFinite(rawTs) && Math.abs(now - rawTs) < 7 * 24 * 3600 * 1000 ? rawTs : now;
    trackerData.events.push({
      id: `ev_${now.toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
      playerId,
      displayName: p.displayName,
      type,
      label,
      clubId: clubId || undefined,
      superstar: superstar || undefined,
      screen: screen || undefined,
      tsUtc,
    });
    if (trackerData.events.length > MAX_TRACKED_EVENTS) {
      trackerData.events.splice(0, trackerData.events.length - MAX_TRACKED_EVENTS);
    }
    trackerDirty = true;
    res.json({ ok: true });
  };

  app.post('/api/track/heartbeat', handleTrackHeartbeat);
  app.post(`${BASE_PATH}/api/track/heartbeat`, handleTrackHeartbeat);
  app.post('/api/track/event', handleTrackEvent);
  app.post(`${BASE_PATH}/api/track/event`, handleTrackEvent);

  const requireAdminAuth = (req: Request, res: Response): boolean => {
    res.setHeader('Cache-Control', 'no-store');
    if (!verifyAdminToken(req.headers.authorization)) {
      res.status(401).json({ ok: false, error: 'Admin authentication required.' });
      return false;
    }
    return true;
  };

  const handleTrackerOverview = (req: Request, res: Response) => {
    if (!requireAdminAuth(req, res)) return;
    res.json(buildTrackerOverview());
  };

  const handleTrackerExport = (req: Request, res: Response) => {
    if (!requireAdminAuth(req, res)) return;
    flushTrackerToDisk();
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', 'attachment; filename="ikfc-player-tracker.json"');
    res.send(JSON.stringify(buildTrackerOverview(), null, 2));
  };

  const handleTrackerClear = (req: Request, res: Response) => {
    if (!requireAdminAuth(req, res)) return;
    trackerData = { players: {}, events: [] };
    trackerDirty = true;
    flushTrackerToDisk();
    res.json({ ok: true });
  };

  const handleAssistantQuery = (req: Request, res: Response) => {
    if (!requireAdminAuth(req, res)) return;
    const rawQuery = sanitizeStr(req.body?.query, 300).toLowerCase();
    const ov = buildTrackerOverview();
    const s = ov.summary;
    const topClub = ov.clubBreakdown[0];
    const ronaldoCount = ov.superstarBreakdown.find((x) => x.superstar === 'ronaldo')?.count ?? 0;
    const messiCount = ov.superstarBreakdown.find((x) => x.superstar === 'messi')?.count ?? 0;
    const recentErrors = ov.recentEvents.filter((e) => e.type === 'error').slice(0, 5);
    const onlinePlayers = ov.players.filter((p) => p.isOnline);

    let answer = '';
    const metrics: { label: string; value: string }[] = [];
    const recommendations: string[] = [];

    if (/online|who is|active now|live/.test(rawQuery)) {
      if (onlinePlayers.length === 0) {
        answer = `There are currently 0 players online (last 90 seconds). ${s.activeToday} unique player(s) have visited today and ${s.totalPlayers} total player(s) are recorded.`;
      } else {
        const names = onlinePlayers
          .slice(0, 8)
          .map((p) => `${p.displayName} (${p.lastScreen}, ${p.deviceType}${p.avgFps ? `, ${p.avgFps} FPS` : ''})`)
          .join(', ');
        answer = `${onlinePlayers.length} player(s) online right now: ${names}.`;
      }
      metrics.push(
        { label: 'Online Now', value: String(s.onlineNow) },
        { label: 'Active Today', value: String(s.activeToday) },
        { label: 'Total Players', value: String(s.totalPlayers) },
        { label: 'Sessions', value: String(s.totalSessions) }
      );
    } else if (/fps|perf|lag|slow|health|smooth|stutter/.test(rawQuery)) {
      const fpsLabel = s.avgFps !== null ? `${s.avgFps} FPS` : 'No FPS sample yet';
      answer =
        s.avgFps === null
          ? `Performance monitoring is active, with ${s.perfWarningCount} low-FPS warning(s) recorded. Play a match to populate live FPS telemetry.`
          : s.avgFps >= 50
          ? `Healthy frame pacing! Average reported FPS across tracked players is ${fpsLabel} with ${s.perfWarningCount} low-FPS warning(s).`
          : `Average reported FPS is ${fpsLabel} with ${s.perfWarningCount} low-FPS warning(s). Some devices may benefit from Medium/Low graphics quality preset.`;
      metrics.push(
        { label: 'Average FPS', value: s.avgFps !== null ? String(s.avgFps) : '—' },
        { label: 'FPS Warnings', value: String(s.perfWarningCount) },
        { label: 'Runtime Errors', value: String(s.errorCount) },
        { label: 'Online Devices', value: String(s.onlineNow) }
      );
      if (s.perfWarningCount > 0) {
        recommendations.push('Recommend players on older phones switch Graphics Quality to Medium or Auto.');
      } else {
        recommendations.push('No sustained frame-drop alerts reported so far.');
      }
    } else if (/ronaldo|messi|star|superstar/.test(rawQuery)) {
      const total = ronaldoCount + messiCount;
      const leader =
        total === 0
          ? 'No superstar picks tracked yet'
          : ronaldoCount > messiCount
          ? `Ronaldo leads (${ronaldoCount} vs ${messiCount})`
          : messiCount > ronaldoCount
          ? `Messi leads (${messiCount} vs ${ronaldoCount})`
          : `Ronaldo and Messi are tied (${ronaldoCount} each)`;
      answer = `Superstar preference breakdown: ${leader}.`;
      metrics.push(
        { label: 'Ronaldo Picks', value: String(ronaldoCount) },
        { label: 'Messi Picks', value: String(messiCount) },
        { label: 'Goals Scored', value: String(s.totalGoals) },
        { label: 'Matches', value: String(s.totalMatchesStarted) }
      );
    } else if (/club|team|popular/.test(rawQuery)) {
      const clubList = ov.clubBreakdown
        .slice(0, 5)
        .map((c) => `${c.clubId.replace(/_/g, ' ')} (${c.count})`)
        .join(', ');
      answer = topClub
        ? `Most popular club right now: ${topClub.clubId.replace(/_/g, ' ')} with ${topClub.count} player(s). Full ranking: ${clubList}.`
        : 'No club selections have been recorded yet.';
      metrics.push(
        { label: 'Top Club', value: topClub ? topClub.clubId.replace(/_/g, ' ').toUpperCase() : '—' },
        { label: 'Tracked Clubs', value: String(ov.clubBreakdown.length) },
        { label: 'Total Players', value: String(s.totalPlayers) },
        { label: 'Matches', value: String(s.totalMatchesStarted) }
      );
    } else if (/error|bug|crash|warn|issue|problem/.test(rawQuery)) {
      if (recentErrors.length === 0) {
        answer = `Clean bill of health! Zero runtime errors logged across ${s.totalSessions} session(s). (${s.perfWarningCount} low-FPS warning(s)).`;
      } else {
        answer = `${s.errorCount} runtime error(s) logged. Most recent: ${recentErrors
          .map((e) => `"${e.label}" (${formatPktNow(e.tsUtc)})`)
          .join('; ')}.`;
        recommendations.push('Review Activity & Errors tab for exact timestamps and affected devices.');
      }
      metrics.push(
        { label: 'Errors', value: String(s.errorCount) },
        { label: 'FPS Warnings', value: String(s.perfWarningCount) },
        { label: 'Events Logged', value: String(ov.recentEvents.length) },
        { label: 'Online Now', value: String(s.onlineNow) }
      );
    } else {
      answer = `IK FC Live Summary (${ov.serverTimePkt} PKT):\n• ${s.onlineNow} player(s) online right now (${s.totalPlayers} total tracked, ${s.activeToday} active today).\n• ${s.totalMatchesStarted} match(es) started, ${s.totalMatchesCompleted} completed, ${s.totalGoals} goal(s) scored.\n• Superstar split: Ronaldo ${ronaldoCount} vs Messi ${messiCount}.${topClub ? ` Top club: ${topClub.clubId.replace(/_/g, ' ')}.` : ''}\n• Health: ${s.avgFps !== null ? `${s.avgFps} avg FPS` : 'waiting for FPS samples'}, ${s.errorCount} error(s), ${s.perfWarningCount} perf warning(s).`;
      metrics.push(
        { label: 'Online Now', value: String(s.onlineNow) },
        { label: 'Total Players', value: String(s.totalPlayers) },
        { label: 'Goals Scored', value: String(s.totalGoals) },
        { label: 'Avg FPS', value: s.avgFps !== null ? String(s.avgFps) : '—' }
      );
      if (s.totalPlayers === 0) {
        recommendations.push('Play a match or open the app on another device to see live player stats populate automatically.');
      }
      if (s.errorCount > 0) {
        recommendations.push(`Check the ${s.errorCount} logged error(s) in the Activity & Errors tab.`);
      }
    }

    res.json({ ok: true, answer, metrics, recommendations });
  };

  app.get(['/api/admin/tracker/overview', `${BASE_PATH}/api/admin/tracker/overview`], handleTrackerOverview);
  app.get(['/api/admin/tracker/export', `${BASE_PATH}/api/admin/tracker/export`], handleTrackerExport);
  app.post(['/api/admin/tracker/clear', `${BASE_PATH}/api/admin/tracker/clear`], handleTrackerClear);
  app.post(['/api/admin/assistant/query', `${BASE_PATH}/api/admin/assistant/query`], handleAssistantQuery);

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
