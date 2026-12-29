// IKFC 2027 Official Launch System — Trusted Time & Admin Gate
// Target: 1 January 2027, 12:00 AM Pakistan Standard Time (PKT, UTC+5)
// Equivalent UTC instant: 2026-12-31T19:00:00.000Z

export const LAUNCH_TARGET_UTC_MS = Date.UTC(2026, 11, 31, 19, 0, 0);

const VERIFIED_LAUNCH_STORAGE_KEY = 'ikfc_2027_launch_verified_v1';
const LAST_TRUSTED_UTC_STORAGE_KEY = 'ikfc_2027_last_trusted_utc_v1';
const ADMIN_SESSION_STORAGE_KEY = 'ikfc_2027_admin_session_v1';

// Exact administrator bypass code (pre-launch access only)
const ADMIN_ACCESS_CODE = 'ibrahim1';

export type TimeSource = 'verified_cache' | 'server' | 'fallback_local';

export interface CountdownParts {
  totalMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isLaunched: boolean;
}

export interface SyncResult {
  utcMs: number;
  source: TimeSource;
  verifiedByServer: boolean;
}

interface VerifiedLaunchRecord {
  unlocked: boolean;
  verifiedAtUtc: number;
}

export function isVerifiedPubliclyLaunched(): boolean {
  try {
    const raw = localStorage.getItem(VERIFIED_LAUNCH_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Partial<VerifiedLaunchRecord>;
    return parsed.unlocked === true && typeof parsed.verifiedAtUtc === 'number' && parsed.verifiedAtUtc >= LAUNCH_TARGET_UTC_MS;
  } catch {
    return false;
  }
}

export function persistVerifiedPublicLaunch(verifiedUtcMs: number): void {
  if (verifiedUtcMs < LAUNCH_TARGET_UTC_MS) return;
  try {
    const record: VerifiedLaunchRecord = {
      unlocked: true,
      verifiedAtUtc: verifiedUtcMs,
    };
    localStorage.setItem(VERIFIED_LAUNCH_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage quota issues
  }
}

function readLastTrustedUtc(): number {
  try {
    const raw = localStorage.getItem(LAST_TRUSTED_UTC_STORAGE_KEY);
    if (!raw) return 0;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

function saveLastTrustedUtc(utcMs: number): void {
  if (!Number.isFinite(utcMs) || utcMs <= 0) return;
  try {
    const prev = readLastTrustedUtc();
    if (utcMs > prev) {
      localStorage.setItem(LAST_TRUSTED_UTC_STORAGE_KEY, String(Math.floor(utcMs)));
    }
  } catch {
    // Ignore storage quota issues
  }
}

export function hasAdminSession(): boolean {
  try {
    return sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveAdminSession(): void {
  try {
    sessionStorage.setItem(ADMIN_SESSION_STORAGE_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

export function clearAdminSession(): void {
  try {
    sessionStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function verifyAdminCode(input: string): boolean {
  return input === ADMIN_ACCESS_CODE;
}

export function getCountdownParts(nowUtcMs: number): CountdownParts {
  const totalMs = Math.max(0, LAUNCH_TARGET_UTC_MS - nowUtcMs);
  if (totalMs <= 0) {
    return { totalMs: 0, days: 0, hours: 0, minutes: 0, seconds: 0, isLaunched: true };
  }
  const totalSeconds = Math.ceil(totalMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { totalMs, days, hours, minutes, seconds, isLaunched: false };
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

async function fetchSameOriginServerDate(): Promise<number | null> {
  try {
    const base = `${window.location.origin}${window.location.pathname}`;
    const url = `${base}?_ikfc_ts=${Date.now()}`;
    const reqStart = performance.now();
    const res = await fetchWithTimeout(
      url,
      {
        method: 'HEAD',
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-store' },
      },
      3200
    );
    const reqEnd = performance.now();
    const dateHeader = res.headers.get('Date') || res.headers.get('date');
    if (!dateHeader) return null;
    const parsed = Date.parse(dateHeader);
    if (!Number.isFinite(parsed) || parsed < Date.UTC(2024, 0, 1)) return null;
    // Account for half round-trip latency
    const rttHalf = Math.min(2000, Math.max(0, (reqEnd - reqStart) * 0.5));
    return parsed + rttHalf;
  } catch {
    return null;
  }
}

async function fetchTimeApiIo(): Promise<number | null> {
  try {
    const reqStart = performance.now();
    const res = await fetchWithTimeout(
      'https://timeapi.io/api/Time/current/zone?timeZone=UTC',
      { method: 'GET', cache: 'no-store' },
      3500
    );
    const reqEnd = performance.now();
    if (!res.ok) return null;
    const data = (await res.json()) as { dateTime?: string };
    if (!data?.dateTime) return null;
    const iso = data.dateTime.endsWith('Z') ? data.dateTime : `${data.dateTime}Z`;
    const parsed = Date.parse(iso);
    if (!Number.isFinite(parsed) || parsed < Date.UTC(2024, 0, 1)) return null;
    return parsed + Math.min(2000, Math.max(0, (reqEnd - reqStart) * 0.5));
  } catch {
    return null;
  }
}

async function fetchWorldTimeApi(): Promise<number | null> {
  try {
    const reqStart = performance.now();
    const res = await fetchWithTimeout(
      'https://worldtimeapi.org/api/timezone/Etc/UTC',
      { method: 'GET', cache: 'no-store' },
      3500
    );
    const reqEnd = performance.now();
    if (!res.ok) return null;
    const data = (await res.json()) as { unixtime?: number; utc_datetime?: string };
    let parsed = NaN;
    if (typeof data?.unixtime === 'number') {
      parsed = data.unixtime * 1000;
    } else if (data?.utc_datetime) {
      parsed = Date.parse(data.utc_datetime);
    }
    if (!Number.isFinite(parsed) || parsed < Date.UTC(2024, 0, 1)) return null;
    return parsed + Math.min(2000, Math.max(0, (reqEnd - reqStart) * 0.5));
  } catch {
    return null;
  }
}

/**
 * Fetches trusted UTC epoch milliseconds without trusting the device clock when online.
 * Order:
 *  1. Verified permanent launch cache (if already confirmed launched by a server)
 *  2. Same-origin HTTP Date header (fast, works on GitHub Pages & dev/prod hosts)
 *  3. Public UTC time APIs (timeapi.io / worldtimeapi.org)
 *  4. Offline local fallback guarded by last seen trusted timestamp
 */
export async function syncTrustedUtcTime(): Promise<SyncResult> {
  if (isVerifiedPubliclyLaunched()) {
    return {
      utcMs: Math.max(Date.now(), LAUNCH_TARGET_UTC_MS),
      source: 'verified_cache',
      verifiedByServer: true,
    };
  }

  // Try same-origin HTTP Date first (zero CORS issues, fastest on GitHub Pages)
  const sameOriginMs = await fetchSameOriginServerDate();
  if (sameOriginMs !== null) {
    saveLastTrustedUtc(sameOriginMs);
    if (sameOriginMs >= LAUNCH_TARGET_UTC_MS) {
      persistVerifiedPublicLaunch(sameOriginMs);
    }
    return { utcMs: sameOriginMs, source: 'server', verifiedByServer: true };
  }

  // Try external UTC APIs in parallel and take the first valid response
  const externalMs = await new Promise<number | null>((resolve) => {
    let settled = false;
    let remaining = 2;
    const handle = (val: number | null) => {
      if (settled) return;
      if (val !== null) {
        settled = true;
        resolve(val);
        return;
      }
      remaining -= 1;
      if (remaining <= 0) {
        settled = true;
        resolve(null);
      }
    };
    fetchTimeApiIo().then(handle);
    fetchWorldTimeApi().then(handle);
  });

  if (externalMs !== null) {
    saveLastTrustedUtc(externalMs);
    if (externalMs >= LAUNCH_TARGET_UTC_MS) {
      persistVerifiedPublicLaunch(externalMs);
    }
    return { utcMs: externalMs, source: 'server', verifiedByServer: true };
  }

  // Offline / unreachable fallback — guard against clock rollback relative to last trusted timestamp
  const lastTrusted = readLastTrustedUtc();
  const fallbackMs = Math.max(Date.now(), lastTrusted);
  return { utcMs: fallbackMs, source: 'fallback_local', verifiedByServer: false };
}
