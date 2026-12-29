// IKFC 2027 Official Launch System — Server-Side Time & Admin Verification Client
// Target: 1 January 2027, 12:00 AM Pakistan Standard Time (PKT, UTC+5)
// Equivalent UTC instant: 2026-12-31T19:00:00.000Z
// Note: No administrator passcode is ever stored or verified on the client.

export const LAUNCH_TARGET_UTC_MS = Date.UTC(2026, 11, 31, 19, 0, 0);

const VERIFIED_LAUNCH_STORAGE_KEY = 'ikfc_2027_launch_verified_v1';
const LAST_TRUSTED_UTC_STORAGE_KEY = 'ikfc_2027_last_trusted_utc_v1';

// Signed admin Bearer token lives strictly in JS memory (never localStorage/sessionStorage)
let inMemoryAdminToken: string | null = null;

export type TimeSource = 'verified_cache' | 'server_api' | 'server_header' | 'fallback_local';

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
  adminAuthenticated: boolean;
  adminConfigured: boolean;
  needsAdminSetup: boolean;
}

export interface AdminAuthResult {
  ok: boolean;
  error?: string;
  needsSetup?: boolean;
  launched?: boolean;
}

interface VerifiedLaunchRecord {
  unlocked: boolean;
  verifiedAtUtc: number;
}

export function getAdminToken(): string | null {
  return inMemoryAdminToken;
}

export function clearAdminToken(): void {
  inMemoryAdminToken = null;
}

export function isVerifiedPubliclyLaunched(): boolean {
  try {
    const raw = localStorage.getItem(VERIFIED_LAUNCH_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Partial<VerifiedLaunchRecord>;
    return (
      parsed.unlocked === true &&
      typeof parsed.verifiedAtUtc === 'number' &&
      parsed.verifiedAtUtc >= LAUNCH_TARGET_UTC_MS
    );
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

function buildApiCandidates(subPath: string): string[] {
  const base = import.meta.env.BASE_URL.endsWith('/')
    ? import.meta.env.BASE_URL.slice(0, -1)
    : import.meta.env.BASE_URL;
  const first = `/api/${subPath}`;
  const second = `${base}/api/${subPath}`;
  return first === second ? [first] : [first, second];
}

async function fetchServerLaunchStatus(): Promise<{
  serverUtcMs: number;
  isLaunched: boolean;
  adminAuthenticated: boolean;
  adminConfigured: boolean;
  needsAdminSetup: boolean;
} | null> {
  const headers: Record<string, string> = { 'Cache-Control': 'no-store' };
  if (inMemoryAdminToken) {
    headers.Authorization = `Bearer ${inMemoryAdminToken}`;
  }
  for (const url of buildApiCandidates('launch-status')) {
    try {
      const reqStart = performance.now();
      const res = await fetchWithTimeout(
        `${url}?_ts=${Date.now()}`,
        { method: 'GET', cache: 'no-store', headers },
        3200
      );
      const reqEnd = performance.now();
      if (!res.ok) continue;
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) continue;
      const data = (await res.json()) as {
        serverUtcMs?: number;
        isLaunched?: boolean;
        adminAuthenticated?: boolean;
        adminConfigured?: boolean;
        needsAdminSetup?: boolean;
      };
      if (typeof data.serverUtcMs !== 'number' || !Number.isFinite(data.serverUtcMs)) continue;
      const rttHalf = Math.min(2000, Math.max(0, (reqEnd - reqStart) * 0.5));
      return {
        serverUtcMs: data.serverUtcMs + rttHalf,
        isLaunched: Boolean(data.isLaunched),
        adminAuthenticated: Boolean(data.adminAuthenticated),
        adminConfigured: Boolean(data.adminConfigured),
        needsAdminSetup: Boolean(data.needsAdminSetup),
      };
    } catch {
      // Try next candidate
    }
  }
  return null;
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
    return parsed + Math.min(2000, Math.max(0, (reqEnd - reqStart) * 0.5));
  } catch {
    return null;
  }
}

async function fetchExternalUtcMs(): Promise<number | null> {
  const fromTimeApi = async (): Promise<number | null> => {
    try {
      const reqStart = performance.now();
      const res = await fetchWithTimeout(
        'https://timeapi.io/api/Time/current/zone?timeZone=UTC',
        { method: 'GET', cache: 'no-store' },
        3200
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
  };

  const fromWorldTime = async (): Promise<number | null> => {
    try {
      const reqStart = performance.now();
      const res = await fetchWithTimeout(
        'https://worldtimeapi.org/api/timezone/Etc/UTC',
        { method: 'GET', cache: 'no-store' },
        3200
      );
      const reqEnd = performance.now();
      if (!res.ok) return null;
      const data = (await res.json()) as { unixtime?: number; utc_datetime?: string };
      const parsed =
        typeof data?.unixtime === 'number'
          ? data.unixtime * 1000
          : data?.utc_datetime
          ? Date.parse(data.utc_datetime)
          : NaN;
      if (!Number.isFinite(parsed) || parsed < Date.UTC(2024, 0, 1)) return null;
      return parsed + Math.min(2000, Math.max(0, (reqEnd - reqStart) * 0.5));
    } catch {
      return null;
    }
  };

  return new Promise<number | null>((resolve) => {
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
    fromTimeApi().then(handle);
    fromWorldTime().then(handle);
  });
}

export async function verifyAdminCodeOnServer(code: string): Promise<AdminAuthResult> {
  for (const url of buildApiCandidates('admin/verify')) {
    try {
      const res = await fetchWithTimeout(
        url,
        {
          method: 'POST',
          cache: 'no-store',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'IKFC2027',
          },
          body: JSON.stringify({ code }),
        },
        4500
      );
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) continue;
      const data = (await res.json()) as {
        ok?: boolean;
        token?: string;
        error?: string;
        needsSetup?: boolean;
        launched?: boolean;
      };
      if (res.ok && data.ok) {
        if (typeof data.token === 'string') {
          inMemoryAdminToken = data.token;
        }
        return { ok: true, launched: Boolean(data.launched) };
      }
      return {
        ok: false,
        error: data.error || 'Invalid administrator code.',
        needsSetup: Boolean(data.needsSetup),
      };
    } catch {
      // Try next candidate
    }
  }
  return {
    ok: false,
    error: 'Unable to reach verification server. Please check your connection.',
  };
}

export async function setupAdminCodeOnServer(code: string): Promise<AdminAuthResult> {
  for (const url of buildApiCandidates('admin/setup')) {
    try {
      const res = await fetchWithTimeout(
        url,
        {
          method: 'POST',
          cache: 'no-store',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'IKFC2027',
          },
          body: JSON.stringify({ code }),
        },
        4500
      );
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) continue;
      const data = (await res.json()) as {
        ok?: boolean;
        token?: string;
        error?: string;
      };
      if (res.ok && data.ok) {
        if (typeof data.token === 'string') {
          inMemoryAdminToken = data.token;
        }
        return { ok: true };
      }
      return {
        ok: false,
        error: data.error || 'Could not save administrator code.',
      };
    } catch {
      // Try next candidate
    }
  }
  return {
    ok: false,
    error: 'Unable to reach setup server. Please try again.',
  };
}

/**
 * Fetches authoritative UTC time without trusting the device clock when online.
 * Order:
 *  1. Verified permanent launch cache (once a server has confirmed launch)
 *  2. Backend /api/launch-status (authoritative server clock + admin auth check)
 *  3. Same-origin HTTP Date header (static/offline-resilient fallback)
 *  4. Public UTC time APIs (timeapi.io / worldtimeapi.org)
 *  5. Offline local fallback guarded by last seen trusted timestamp
 */
export async function syncTrustedUtcTime(): Promise<SyncResult> {
  if (isVerifiedPubliclyLaunched()) {
    return {
      utcMs: Math.max(Date.now(), LAUNCH_TARGET_UTC_MS),
      source: 'verified_cache',
      verifiedByServer: true,
      adminAuthenticated: Boolean(inMemoryAdminToken),
      adminConfigured: true,
      needsAdminSetup: false,
    };
  }

  const serverStatus = await fetchServerLaunchStatus();
  if (serverStatus) {
    saveLastTrustedUtc(serverStatus.serverUtcMs);
    if (serverStatus.isLaunched || serverStatus.serverUtcMs >= LAUNCH_TARGET_UTC_MS) {
      persistVerifiedPublicLaunch(serverStatus.serverUtcMs);
    }
    return {
      utcMs: serverStatus.serverUtcMs,
      source: 'server_api',
      verifiedByServer: true,
      adminAuthenticated: serverStatus.adminAuthenticated,
      adminConfigured: serverStatus.adminConfigured,
      needsAdminSetup: serverStatus.needsAdminSetup,
    };
  }

  const sameOriginMs = await fetchSameOriginServerDate();
  if (sameOriginMs !== null) {
    saveLastTrustedUtc(sameOriginMs);
    if (sameOriginMs >= LAUNCH_TARGET_UTC_MS) {
      persistVerifiedPublicLaunch(sameOriginMs);
    }
    return {
      utcMs: sameOriginMs,
      source: 'server_header',
      verifiedByServer: true,
      adminAuthenticated: Boolean(inMemoryAdminToken),
      adminConfigured: true,
      needsAdminSetup: false,
    };
  }

  const externalMs = await fetchExternalUtcMs();
  if (externalMs !== null) {
    saveLastTrustedUtc(externalMs);
    if (externalMs >= LAUNCH_TARGET_UTC_MS) {
      persistVerifiedPublicLaunch(externalMs);
    }
    return {
      utcMs: externalMs,
      source: 'server_header',
      verifiedByServer: true,
      adminAuthenticated: Boolean(inMemoryAdminToken),
      adminConfigured: true,
      needsAdminSetup: false,
    };
  }

  const lastTrusted = readLastTrustedUtc();
  return {
    utcMs: Math.max(Date.now(), lastTrusted),
    source: 'fallback_local',
    verifiedByServer: false,
    adminAuthenticated: Boolean(inMemoryAdminToken),
    adminConfigured: true,
    needsAdminSetup: false,
  };
}
