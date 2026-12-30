// Lightweight, offline-safe real player activity & performance tracker for IK FC 2026 / IKFC 2027.
// Never blocks gameplay, never throws console errors, and queues events while offline.

const PLAYER_ID_KEY = 'ikfc_player_tracker_id_v1';
const PLAYER_NAME_KEY = 'ikfc_player_tracker_name_v1';
const EVENT_QUEUE_KEY = 'ikfc_player_tracker_queue_v1';
const MAX_QUEUED_EVENTS = 60;

export type TrackedEventType =
  | 'session_start'
  | 'screen_view'
  | 'match_start'
  | 'goal_scored'
  | 'match_complete'
  | 'perf_warning'
  | 'error';

export interface TrackHeartbeatPayload {
  playerId: string;
  displayName?: string;
  screen: string;
  phase?: string;
  clubId?: string;
  superstar?: string;
  deviceType: 'mobile' | 'tablet' | 'desktop';
  platform: string;
  browser: string;
  language: string;
  timezone: string;
  playSecondsDelta: number;
  avgFps?: number;
  isNewSession?: boolean;
}

export interface TrackEventPayload {
  playerId: string;
  displayName?: string;
  type: TrackedEventType;
  label: string;
  clubId?: string;
  superstar?: string;
  screen?: string;
  meta?: Record<string, string | number | boolean>;
  tsUtc: number;
}

function getApiBase(): string {
  const rawBase = import.meta.env.BASE_URL || '/';
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  return `${base}api`;
}

function safeLocalGet(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeLocalSet(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
  } catch {
    // Ignore quota errors
  }
}

export function getOrCreateTrackerPlayerId(): string {
  const existing = safeLocalGet(PLAYER_ID_KEY);
  if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) return existing;
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  const id = `plr_${rand}`;
  safeLocalSet(PLAYER_ID_KEY, id);
  return id;
}

export function getTrackerDisplayName(): string {
  const saved = safeLocalGet(PLAYER_NAME_KEY);
  if (saved && saved.trim().length > 0) return saved.trim().slice(0, 32);
  const id = getOrCreateTrackerPlayerId();
  return `Player-${id.slice(-4).toUpperCase()}`;
}

export function setTrackerDisplayName(name: string): void {
  const clean = name.trim().slice(0, 32);
  if (clean) safeLocalSet(PLAYER_NAME_KEY, clean);
}

function detectDeviceInfo(): {
  deviceType: 'mobile' | 'tablet' | 'desktop';
  platform: string;
  browser: string;
  language: string;
  timezone: string;
} {
  if (typeof navigator === 'undefined') {
    return { deviceType: 'desktop', platform: 'Unknown', browser: 'Unknown', language: 'en', timezone: 'UTC' };
  }
  const ua = navigator.userAgent || '';
  const isTablet = /iPad|Tablet|PlayBook/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua));
  const isMobile = !isTablet && /Mobi|Android|iPhone|iPod/i.test(ua);
  const deviceType = isTablet ? 'tablet' : isMobile ? 'mobile' : 'desktop';

  let platform = 'Other';
  if (/Windows/i.test(ua)) platform = 'Windows';
  else if (/Android/i.test(ua)) platform = 'Android';
  else if (/iPhone|iPad|iPod/i.test(ua)) platform = 'iOS';
  else if (/Mac OS X|Macintosh/i.test(ua)) platform = 'macOS';
  else if (/Linux/i.test(ua)) platform = 'Linux';

  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Chrome';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';

  const timezone = (() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch {
      return 'UTC';
    }
  })();

  return {
    deviceType,
    platform,
    browser,
    language: (navigator.language || 'en').slice(0, 12),
    timezone: timezone.slice(0, 40),
  };
}

class PlayerTracker {
  private playerId = '';
  private sessionStarted = false;
  private currentScreen = 'MAIN_MENU';
  private currentPhase = 'IDLE';
  private clubId = 'real_madrid';
  private superstar = 'ronaldo';
  private lastHeartbeatMs = 0;
  private lastErrorSentMs = 0;
  private lastPerfSentMs = 0;
  private latestAvgFps: number | undefined = undefined;
  private heartbeatTimer: number | null = null;
  private initialized = false;
  private flushingQueue = false;

  public init(): void {
    if (this.initialized || typeof window === 'undefined') return;
    this.initialized = true;
    this.playerId = getOrCreateTrackerPlayerId();
    this.lastHeartbeatMs = Date.now();

    // Send initial session heartbeat & event asynchronously without blocking render
    window.setTimeout(() => {
      if (!this.sessionStarted) {
        this.sessionStarted = true;
        this.sendHeartbeat(0, true);
        this.trackEvent('session_start', `Session started on ${detectDeviceInfo().platform}`);
      }
      this.flushQueue();
    }, 800);

    // Lightweight heartbeat every 30s (skipped when tab hidden)
    this.heartbeatTimer = window.setInterval(() => {
      if (document.hidden) return;
      const now = Date.now();
      const deltaSec = Math.min(60, Math.max(0, Math.round((now - this.lastHeartbeatMs) / 1000)));
      this.lastHeartbeatMs = now;
      this.sendHeartbeat(deltaSec, false);
      this.flushQueue();
    }, 30000);

    window.addEventListener('online', () => this.flushQueue());
    window.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        this.lastHeartbeatMs = Date.now();
        this.sendHeartbeat(0, false);
      }
    });

    // Silently forward real runtime errors (throttled to max 1 per 15s)
    window.addEventListener('error', (evt) => {
      const now = Date.now();
      if (now - this.lastErrorSentMs < 15000) return;
      const msg = String(evt.message || 'Runtime error').slice(0, 140);
      if (/Script error\.?$/i.test(msg)) return;
      this.lastErrorSentMs = now;
      this.trackEvent('error', msg);
    });

    window.addEventListener('unhandledrejection', (evt) => {
      const now = Date.now();
      if (now - this.lastErrorSentMs < 15000) return;
      const reason = evt.reason instanceof Error ? evt.reason.message : String(evt.reason || 'Unhandled promise rejection');
      this.lastErrorSentMs = now;
      this.trackEvent('error', reason.slice(0, 140));
    });
  }

  public dispose(): void {
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    this.initialized = false;
  }

  public setContext(ctx: { screen?: string; phase?: string; clubId?: string; superstar?: string }): void {
    const prevScreen = this.currentScreen;
    if (ctx.screen) this.currentScreen = ctx.screen;
    if (ctx.phase) this.currentPhase = ctx.phase;
    if (ctx.clubId) this.clubId = ctx.clubId;
    if (ctx.superstar) this.superstar = ctx.superstar;
    if (!this.initialized) return;
    if (ctx.screen && ctx.screen !== prevScreen) {
      this.trackEvent('screen_view', `Opened ${ctx.screen.replace(/_/g, ' ')}`);
      this.sendHeartbeat(0, false);
    }
  }

  public reportFpsSample(avgFps: number): void {
    if (!Number.isFinite(avgFps) || avgFps <= 0 || avgFps > 240) return;
    this.latestAvgFps = Math.round(avgFps);
    const now = Date.now();
    if (avgFps < 28 && now - this.lastPerfSentMs > 45000) {
      this.lastPerfSentMs = now;
      this.trackEvent('perf_warning', `Low FPS detected: ${Math.round(avgFps)} FPS`, {
        fps: Math.round(avgFps),
      });
    }
  }

  public trackEvent(
    type: TrackedEventType,
    label: string,
    meta?: Record<string, string | number | boolean>
  ): void {
    if (typeof window === 'undefined') return;
    if (!this.playerId) this.playerId = getOrCreateTrackerPlayerId();
    const payload: TrackEventPayload = {
      playerId: this.playerId,
      displayName: getTrackerDisplayName(),
      type,
      label: label.slice(0, 140),
      clubId: this.clubId,
      superstar: this.superstar,
      screen: this.currentScreen,
      meta,
      tsUtc: Date.now(),
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this.enqueueEvent(payload);
      return;
    }

    fetch(`${getApiBase()}/track/event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'ikfc-tracker' },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {
      this.enqueueEvent(payload);
    });
  }

  private sendHeartbeat(playSecondsDelta: number, isNewSession: boolean): void {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    if (!this.playerId) this.playerId = getOrCreateTrackerPlayerId();
    const dev = detectDeviceInfo();
    const payload: TrackHeartbeatPayload = {
      playerId: this.playerId,
      displayName: getTrackerDisplayName(),
      screen: this.currentScreen,
      phase: this.currentPhase,
      clubId: this.clubId,
      superstar: this.superstar,
      ...dev,
      playSecondsDelta,
      avgFps: this.latestAvgFps,
      isNewSession,
    };

    fetch(`${getApiBase()}/track/heartbeat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'ikfc-tracker' },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {
      // Silently ignore offline/transient failures
    });
  }

  private enqueueEvent(payload: TrackEventPayload): void {
    try {
      const raw = safeLocalGet(EVENT_QUEUE_KEY);
      const list = raw ? (JSON.parse(raw) as TrackEventPayload[]) : [];
      list.push(payload);
      if (list.length > MAX_QUEUED_EVENTS) {
        list.splice(0, list.length - MAX_QUEUED_EVENTS);
      }
      safeLocalSet(EVENT_QUEUE_KEY, JSON.stringify(list));
    } catch {
      // Ignore storage issues
    }
  }

  private flushQueue(): void {
    if (this.flushingQueue) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    try {
      const raw = safeLocalGet(EVENT_QUEUE_KEY);
      if (!raw) return;
      const list = JSON.parse(raw) as TrackEventPayload[];
      if (!Array.isArray(list) || list.length === 0) return;
      this.flushingQueue = true;
      const batch = list.slice(0, 10);
      Promise.allSettled(
        batch.map((ev) =>
          fetch(`${getApiBase()}/track/event`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'ikfc-tracker' },
            body: JSON.stringify(ev),
          })
        )
      )
        .then((results) => {
          const remaining = list.slice(batch.length);
          batch.forEach((ev, idx) => {
            if (results[idx]?.status === 'rejected') remaining.push(ev);
          });
          if (remaining.length > 0) {
            safeLocalSet(EVENT_QUEUE_KEY, JSON.stringify(remaining));
          } else {
            try {
              localStorage.removeItem(EVENT_QUEUE_KEY);
            } catch {
              // Ignore
            }
          }
        })
        .finally(() => {
          this.flushingQueue = false;
        });
    } catch {
      this.flushingQueue = false;
    }
  }
}

export const playerTracker = new PlayerTracker();
