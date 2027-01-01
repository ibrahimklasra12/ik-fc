import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getAdminToken, verifyAdminCode } from '../utils/launchGate';
import { soundFx } from '../utils/soundFx';

interface TrackedPlayerView {
  playerId: string;
  displayName: string;
  firstSeenAt: number;
  lastSeenAt: number;
  isOnline: boolean;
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

interface TrackedEventView {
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

interface TrackerOverview {
  serverTimeUtc: number;
  serverTimePkt: string;
  summary: {
    onlineNow: number;
    activeToday: number;
    totalPlayers: number;
    totalSessions: number;
    totalMatchesStarted: number;
    totalMatchesCompleted: number;
    totalGoals: number;
    avgFps: number | null;
    errorCount: number;
    perfWarningCount: number;
  };
  clubBreakdown: { clubId: string; count: number }[];
  superstarBreakdown: { superstar: string; count: number }[];
  deviceBreakdown: { deviceType: string; count: number }[];
  players: TrackedPlayerView[];
  recentEvents: TrackedEventView[];
}

interface AssistantMessage {
  id: string;
  role: 'admin' | 'assistant';
  text: string;
  metrics?: { label: string; value: string }[];
  recommendations?: string[];
  ts: string;
}

interface AdminDashboardModalProps {
  isOpen: boolean;
  initialTab?: AdminTab;
  onClose: () => void;
}

type AdminTab = 'overview' | 'players' | 'events' | 'assistant';

const ASSISTANT_HISTORY_KEY = 'ikfc27_admin_assistant_history_v1';

function createWelcomeMessage(): AssistantMessage {
  return {
    id: 'welcome',
    role: 'assistant',
    text: 'Assalam-o-Alaikum Ibrahim! Your private IK FC 27 AI Admin Assistant is live. Write in English or Roman Urdu — ask about live players, performance, bugs, updates, or ideas for your game.',
    ts: formatPktTime(Date.now()),
  };
}

const QUICK_PROMPTS = [
  'Give me a full summary',
  'Abhi kitne players online hain?',
  'Performance & FPS health report',
  'Ronaldo vs Messi popularity',
  'What should I improve next?',
  'Any errors or warnings?',
];

function getApiBase(): string {
  const rawBase = import.meta.env.BASE_URL || '/';
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  return `${base}api`;
}

function formatPktTime(utcMs: number): string {
  try {
    return new Intl.DateTimeFormat('en-PK', {
      timeZone: 'Asia/Karachi',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date(utcMs));
  } catch {
    return new Date(utcMs).toLocaleTimeString();
  }
}

function formatDuration(sec: number): string {
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m < 60) return `${m}m ${s}s`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

function formatClubLabel(clubId: string): string {
  return (clubId || 'unknown')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export const AdminDashboardModal: React.FC<AdminDashboardModalProps> = ({
  isOpen,
  initialTab = 'overview',
  onClose,
}) => {
  const [tab, setTab] = useState<AdminTab>(initialTab);
  const [overview, setOverview] = useState<TrackerOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsReauth, setNeedsReauth] = useState(false);
  const [reauthPwd, setReauthPwd] = useState('');
  const [reauthBusy, setReauthBusy] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [eventFilter, setEventFilter] = useState<string>('all');
  const [assistantInput, setAssistantInput] = useState('');
  const [assistantBusy, setAssistantBusy] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [messages, setMessages] = useState<AssistantMessage[]>(() => {
    try {
      const raw = localStorage.getItem(ASSISTANT_HISTORY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AssistantMessage[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return [createWelcomeMessage()];
  });
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    try {
      localStorage.setItem(ASSISTANT_HISTORY_KEY, JSON.stringify(messages.slice(-40)));
    } catch {
      // Ignore storage quota errors
    }
  }, [messages]);

  const handleClearChat = () => {
    soundFx.playClick();
    const fresh = [createWelcomeMessage()];
    setMessages(fresh);
    try {
      localStorage.setItem(ASSISTANT_HISTORY_KEY, JSON.stringify(fresh));
    } catch {
      // Ignore
    }
  };

  const fetchOverview = useCallback(async (silent = false) => {
    const token = getAdminToken();
    if (!token) {
      setNeedsReauth(true);
      setErrorMsg(null);
      return;
    }
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`${getApiBase()}/admin/tracker/overview`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Requested-With': 'ikfc-admin',
        },
        cache: 'no-store',
      });
      if (res.status === 401) {
        setNeedsReauth(true);
        setErrorMsg('Admin session token expired. Re-enter password to reconnect.');
        return;
      }
      if (!res.ok) {
        setErrorMsg('Unable to fetch player tracking data from server.');
        return;
      }
      const data = (await res.json()) as TrackerOverview;
      setOverview(data);
      setNeedsReauth(false);
      setErrorMsg(null);
    } catch {
      setErrorMsg('Offline or server unreachable. Live tracking reconnects automatically when online.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    void fetchOverview(false);
    const id = window.setInterval(() => {
      if (!document.hidden && !needsReauth) {
        void fetchOverview(true);
      }
    }, 10000);
    return () => window.clearInterval(id);
  }, [isOpen, needsReauth, fetchOverview]);

  useEffect(() => {
    if (tab === 'assistant') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, tab]);

  const handleReauthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reauthPwd.trim() || reauthBusy) return;
    setReauthBusy(true);
    setErrorMsg(null);
    const res = await verifyAdminCode(reauthPwd.trim());
    setReauthBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Invalid administrator password.');
      return;
    }
    setReauthPwd('');
    setNeedsReauth(false);
    void fetchOverview(false);
  };

  const askAssistant = async (promptText: string) => {
    const q = promptText.trim();
    if (!q || assistantBusy) return;
    const token = getAdminToken();
    if (!token) {
      setNeedsReauth(true);
      return;
    }
    soundFx.playClick();
    setAssistantInput('');
    const historyPayload = messages
      .filter((m) => m.id !== 'welcome')
      .slice(-14)
      .map((m) => ({
        role: m.role === 'admin' ? ('user' as const) : ('model' as const),
        text: m.text,
      }));
    setMessages((prev) => [
      ...prev,
      { id: `u_${Date.now()}`, role: 'admin', text: q, ts: formatPktTime(Date.now()) },
    ]);
    setAssistantBusy(true);
    try {
      const res = await fetch(`${getApiBase()}/admin/assistant/query`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-Requested-With': 'ikfc-admin',
        },
        body: JSON.stringify({ query: q, history: historyPayload }),
      });
      if (res.status === 401) {
        setNeedsReauth(true);
        return;
      }
      const data = (await res.json()) as {
        ok?: boolean;
        answer?: string;
        error?: string;
        metrics?: { label: string; value: string }[];
        recommendations?: string[];
      };
      if (!res.ok || data.ok === false) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err_${Date.now()}`,
            role: 'assistant',
            text: data.error || 'AI Assistant could not respond right now. Please try again.',
            ts: formatPktTime(Date.now()),
          },
        ]);
        return;
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: data.answer || 'No response available.',
          metrics: data.metrics,
          recommendations: data.recommendations,
          ts: formatPktTime(Date.now()),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'assistant',
          text: 'Could not reach the server. Check your internet connection and try again.',
          ts: formatPktTime(Date.now()),
        },
      ]);
    } finally {
      setAssistantBusy(false);
    }
  };

  const handleExport = async () => {
    const token = getAdminToken();
    if (!token) return;
    try {
      const res = await fetch(`${getApiBase()}/admin/tracker/export`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Requested-With': 'ikfc-admin',
        },
      });
      if (!res.ok) return;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ikfc-tracker-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setErrorMsg('Export failed. Please try again.');
    }
  };

  const handleClearLogs = async () => {
    const token = getAdminToken();
    if (!token) return;
    try {
      const res = await fetch(`${getApiBase()}/admin/tracker/clear`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Requested-With': 'ikfc-admin',
        },
      });
      if (res.ok) {
        setConfirmClear(false);
        void fetchOverview(false);
      }
    } catch {
      setErrorMsg('Failed to clear tracker logs.');
    }
  };

  const filteredPlayers = useMemo(() => {
    if (!overview) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return overview.players;
    return overview.players.filter(
      (p) =>
        p.displayName.toLowerCase().includes(q) ||
        p.playerId.toLowerCase().includes(q) ||
        p.favoriteClub.toLowerCase().includes(q) ||
        p.platform.toLowerCase().includes(q) ||
        p.lastScreen.toLowerCase().includes(q)
    );
  }, [overview, searchQuery]);

  const filteredEvents = useMemo(() => {
    if (!overview) return [];
    if (eventFilter === 'all') return overview.recentEvents;
    return overview.recentEvents.filter((e) => e.type === eventFilter);
  }, [overview, eventFilter]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Global Admin Assistant and Player Tracking Panel"
    >
      <div className="w-full max-w-6xl max-h-[90dvh] flex flex-col rounded-xl border border-amber-400/50 bg-[#080e1d] text-dark-on-surface shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-dark-outline-variant bg-[#0d1426]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-500/20 border border-amber-400/60 flex items-center justify-center text-amber-300">
              <span className="material-symbols-outlined text-xl">admin_panel_settings</span>
            </div>
            <div>
              <h2 className="font-display text-lg sm:text-xl uppercase tracking-tight text-white">
                Global Admin Assistant & Player Tracker
              </h2>
              <p className="font-label text-[11px] uppercase tracking-widest text-amber-300/90">
                Ibrahim Klasra Admin Console {overview ? `• PKT ${overview.serverTimePkt}` : ''}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {!needsReauth && (
              <>
                <button
                  type="button"
                  onClick={() => void fetchOverview(false)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-dark-outline-variant bg-dark-surface-container-high text-xs font-label uppercase hover:border-electric-blue cursor-pointer"
                >
                  <span className="material-symbols-outlined text-sm">refresh</span>
                  <span>Refresh</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleExport()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-electric-blue/50 bg-electric-blue/10 text-electric-blue text-xs font-label uppercase hover:bg-electric-blue/20 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-sm">download</span>
                  <span>Export</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Admin Panel"
              className="w-9 h-9 rounded border border-dark-outline-variant bg-dark-surface-container-high hover:border-card-red hover:text-card-red flex items-center justify-center cursor-pointer"
            >
              <span className="material-symbols-outlined text-lg">close</span>
            </button>
          </div>
        </div>

        {/* Re-auth Gate if page reloaded while offline/memory token cleared */}
        {needsReauth ? (
          <div className="flex-1 flex items-center justify-center p-6">
            <form
              onSubmit={handleReauthSubmit}
              className="w-full max-w-md rounded-xl border border-amber-400/40 bg-[#0d1426] p-6 flex flex-col gap-4"
            >
              <div className="flex items-center gap-2.5 text-amber-300">
                <span className="material-symbols-outlined text-2xl">verified_user</span>
                <h3 className="font-display text-lg uppercase">Reconnect Live Admin Session</h3>
              </div>
              <p className="text-xs text-dark-on-surface-variant font-body leading-relaxed">
                For security, server access tokens are kept only in memory. Enter your administrator password to connect to the live Global Player Tracker & Assistant.
              </p>
              <input
                type="password"
                value={reauthPwd}
                onChange={(e) => setReauthPwd(e.target.value)}
                placeholder="Administrator password"
                autoComplete="current-password"
                className="w-full rounded-lg border border-dark-outline-variant bg-[#060b16] px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
              {errorMsg && <p className="text-xs text-card-red">{errorMsg}</p>}
              <button
                type="submit"
                disabled={reauthBusy || !reauthPwd.trim()}
                className="w-full rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-50 py-2.5 font-label text-xs font-bold uppercase tracking-wider text-[#080e1d] cursor-pointer"
              >
                {reauthBusy ? 'Verifying...' : 'Connect Admin Panel'}
              </button>
            </form>
          </div>
        ) : (
          <>
            {/* Navigation Tabs */}
            <div className="flex items-center gap-1 px-4 sm:px-6 pt-3 border-b border-dark-outline-variant bg-[#0a1020] inner-scroll-x">
              {(
                [
                  { id: 'overview', label: 'Live Overview', icon: 'monitoring' },
                  { id: 'players', label: `Players (${overview?.summary.totalPlayers ?? 0})`, icon: 'group' },
                  { id: 'events', label: `Activity & Errors (${overview?.recentEvents.length ?? 0})`, icon: 'receipt_long' },
                  { id: 'assistant', label: 'Global Admin Assistant', icon: 'support_agent' },
                ] as { id: AdminTab; label: string; icon: string }[]
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setTab(t.id);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-label uppercase tracking-wider border-b-2 whitespace-nowrap cursor-pointer transition-colors ${
                    tab === t.id
                      ? 'border-amber-400 text-amber-300 bg-amber-500/10'
                      : 'border-transparent text-metallic-silver hover:text-white'
                  }`}
                >
                  <span className="material-symbols-outlined text-base">{t.icon}</span>
                  <span>{t.label}</span>
                </button>
              ))}
            </div>

            {errorMsg && (
              <div className="mx-4 sm:mx-6 mt-3 px-3 py-2 rounded border border-card-red/60 bg-card-red/12 text-xs text-card-red">
                {errorMsg}
              </div>
            )}

            {/* Main Scrollable Content */}
            <div className="flex-1 inner-scroll-y p-4 sm:p-6">
              {loading && !overview ? (
                <div className="py-16 text-center text-sm text-metallic-silver">Loading live player tracking data...</div>
              ) : tab === 'overview' && overview ? (
                <div className="flex flex-col gap-5">
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    {[
                      { label: 'Online Now', value: overview.summary.onlineNow, color: 'text-pitch-green', icon: 'radio_button_checked' },
                      { label: 'Total Players', value: overview.summary.totalPlayers, color: 'text-electric-blue', icon: 'groups' },
                      { label: 'Active Today', value: overview.summary.activeToday, color: 'text-white', icon: 'today' },
                      { label: 'Matches Started', value: overview.summary.totalMatchesStarted, color: 'text-amber-300', icon: 'sports_soccer' },
                      { label: 'Goals Scored', value: overview.summary.totalGoals, color: 'text-amber-400', icon: 'trophy' },
                      {
                        label: 'Avg FPS',
                        value: overview.summary.avgFps !== null ? `${overview.summary.avgFps}` : '—',
                        color:
                          overview.summary.avgFps === null
                            ? 'text-metallic-silver'
                            : overview.summary.avgFps >= 48
                            ? 'text-pitch-green'
                            : overview.summary.avgFps >= 30
                            ? 'text-amber-300'
                            : 'text-card-red',
                        icon: 'speed',
                      },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className="rounded-lg border border-dark-outline-variant bg-[#0d1426] p-3.5 flex flex-col gap-1"
                      >
                        <div className="flex items-center justify-between text-dark-on-surface-variant">
                          <span className="font-label text-[10px] uppercase tracking-wider">{stat.label}</span>
                          <span className={`material-symbols-outlined text-base ${stat.color}`}>{stat.icon}</span>
                        </div>
                        <div className={`font-mono text-2xl font-bold ${stat.color}`}>{stat.value}</div>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    {/* Club Popularity */}
                    <div className="rounded-lg border border-dark-outline-variant bg-[#0d1426] p-4 flex flex-col gap-3">
                      <h3 className="font-label text-xs uppercase tracking-wider text-amber-300">Top Selected Clubs</h3>
                      {overview.clubBreakdown.length === 0 ? (
                        <p className="text-xs text-dark-on-surface-variant">No club data recorded yet.</p>
                      ) : (
                        overview.clubBreakdown.slice(0, 6).map((c) => {
                          const max = Math.max(1, overview.clubBreakdown[0]?.count ?? 1);
                          return (
                            <div key={c.clubId} className="flex flex-col gap-1">
                              <div className="flex justify-between text-xs">
                                <span className="text-white">{formatClubLabel(c.clubId)}</span>
                                <span className="font-mono text-electric-blue">{c.count}</span>
                              </div>
                              <div className="h-1.5 rounded-full bg-dark-surface-container-highest overflow-hidden">
                                <div
                                  className="h-full bg-electric-blue rounded-full"
                                  style={{ width: `${Math.round((c.count / max) * 100)}%` }}
                                />
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>

                    {/* Superstar Split */}
                    <div className="rounded-lg border border-dark-outline-variant bg-[#0d1426] p-4 flex flex-col gap-3">
                      <h3 className="font-label text-xs uppercase tracking-wider text-amber-300">Superstar Split</h3>
                      {overview.superstarBreakdown.length === 0 ? (
                        <p className="text-xs text-dark-on-surface-variant">No superstar picks recorded yet.</p>
                      ) : (
                        overview.superstarBreakdown.map((s) => {
                          const total = Math.max(
                            1,
                            overview.superstarBreakdown.reduce((sum, x) => sum + x.count, 0)
                          );
                          const pct = Math.round((s.count / total) * 100);
                          return (
                            <div key={s.superstar} className="flex flex-col gap-1">
                              <div className="flex justify-between text-xs">
                                <span className="text-white uppercase font-label">{s.superstar}</span>
                                <span className="font-mono text-amber-300">{pct}% ({s.count})</span>
                              </div>
                              <div className="h-2 rounded-full bg-dark-surface-container-highest overflow-hidden">
                                <div
                                  className="h-full bg-amber-400 rounded-full"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })
                      )}
                      <div className="mt-2 pt-3 border-t border-dark-outline-variant/60 flex justify-between text-xs">
                        <span className="text-dark-on-surface-variant">Errors Logged</span>
                        <span className={`font-mono font-bold ${overview.summary.errorCount > 0 ? 'text-card-red' : 'text-pitch-green'}`}>
                          {overview.summary.errorCount}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-dark-on-surface-variant">Low FPS Warnings</span>
                        <span className={`font-mono font-bold ${overview.summary.perfWarningCount > 0 ? 'text-amber-300' : 'text-pitch-green'}`}>
                          {overview.summary.perfWarningCount}
                        </span>
                      </div>
                    </div>

                    {/* Devices */}
                    <div className="rounded-lg border border-dark-outline-variant bg-[#0d1426] p-4 flex flex-col gap-3">
                      <h3 className="font-label text-xs uppercase tracking-wider text-amber-300">Device Breakdown</h3>
                      {overview.deviceBreakdown.length === 0 ? (
                        <p className="text-xs text-dark-on-surface-variant">No devices tracked yet.</p>
                      ) : (
                        overview.deviceBreakdown.map((d) => (
                          <div
                            key={d.deviceType}
                            className="flex items-center justify-between px-3 py-2 rounded bg-[#080e1d] border border-dark-outline-variant/60 text-xs"
                          >
                            <span className="uppercase font-label text-metallic-silver">{d.deviceType}</span>
                            <span className="font-mono font-bold text-white">{d.count}</span>
                          </div>
                        ))
                      )}
                      <div className="mt-auto pt-3 border-t border-dark-outline-variant/60 flex items-center justify-between gap-2">
                        {!confirmClear ? (
                          <button
                            type="button"
                            onClick={() => setConfirmClear(true)}
                            className="text-[11px] font-label uppercase text-card-red hover:underline cursor-pointer"
                          >
                            Reset Tracker Logs
                          </button>
                        ) : (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleClearLogs()}
                              className="px-2.5 py-1 rounded bg-card-red text-white text-[10px] font-label uppercase cursor-pointer"
                            >
                              Confirm Clear
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmClear(false)}
                              className="text-[10px] font-label uppercase text-metallic-silver cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ) : tab === 'players' && overview ? (
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search players by name, ID, club, platform, or screen..."
                      className="w-full sm:w-96 rounded-lg border border-dark-outline-variant bg-[#0d1426] px-3.5 py-2 text-xs text-white focus:border-electric-blue focus:outline-none"
                    />
                    <span className="text-xs text-metallic-silver">
                      Showing {filteredPlayers.length} real player{filteredPlayers.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  {filteredPlayers.length === 0 ? (
                    <div className="py-12 text-center text-xs text-dark-on-surface-variant border border-dashed border-dark-outline-variant rounded-lg">
                      No players tracked yet — play a match or wait for visitors to connect.
                    </div>
                  ) : (
                    <div className="inner-scroll-x rounded-lg border border-dark-outline-variant">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-[#0d1426] text-dark-on-surface-variant font-label uppercase text-[10px]">
                          <tr>
                            <th className="px-3 py-2.5">Status</th>
                            <th className="px-3 py-2.5">Player</th>
                            <th className="px-3 py-2.5">Club / Star</th>
                            <th className="px-3 py-2.5">Screen</th>
                            <th className="px-3 py-2.5">Matches</th>
                            <th className="px-3 py-2.5">Goals</th>
                            <th className="px-3 py-2.5">Play Time</th>
                            <th className="px-3 py-2.5">FPS</th>
                            <th className="px-3 py-2.5">Device</th>
                            <th className="px-3 py-2.5">Last Seen (PKT)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-dark-outline-variant/50 bg-[#080e1d]">
                          {filteredPlayers.map((p) => (
                            <tr key={p.playerId} className="hover:bg-[#0d1426]/80">
                              <td className="px-3 py-2.5 whitespace-nowrap">
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-label uppercase ${
                                    p.isOnline
                                      ? 'bg-pitch-green/15 text-pitch-green border border-pitch-green/40'
                                      : 'bg-dark-surface-container-high text-metallic-silver'
                                  }`}
                                >
                                  {p.isOnline ? 'Online' : 'Offline'}
                                </span>
                              </td>
                              <td className="px-3 py-2.5">
                                <div className="font-semibold text-white">{p.displayName}</div>
                                <div className="font-mono text-[10px] text-dark-on-surface-variant">{p.playerId}</div>
                              </td>
                              <td className="px-3 py-2.5 whitespace-nowrap">
                                <div>{formatClubLabel(p.favoriteClub)}</div>
                                <div className="text-[10px] uppercase text-amber-300">{p.favoriteSuperstar}</div>
                              </td>
                              <td className="px-3 py-2.5 whitespace-nowrap font-label uppercase text-[10px] text-electric-blue">
                                {p.lastScreen}
                              </td>
                              <td className="px-3 py-2.5 font-mono">{p.matchesStarted}/{p.matchesCompleted}</td>
                              <td className="px-3 py-2.5 font-mono text-amber-300">{p.goalsScored}</td>
                              <td className="px-3 py-2.5 font-mono">{formatDuration(p.totalPlaySeconds)}</td>
                              <td className="px-3 py-2.5 font-mono">{p.avgFps ?? '—'}</td>
                              <td className="px-3 py-2.5 whitespace-nowrap">
                                {p.deviceType} • {p.platform}
                              </td>
                              <td className="px-3 py-2.5 whitespace-nowrap font-mono text-[11px] text-dark-on-surface-variant">
                                {formatPktTime(p.lastSeenAt)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ) : tab === 'events' && overview ? (
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {['all', 'session_start', 'match_start', 'goal_scored', 'match_complete', 'perf_warning', 'error'].map(
                      (f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setEventFilter(f)}
                          className={`px-2.5 py-1 rounded border text-[10px] font-label uppercase cursor-pointer ${
                            eventFilter === f
                              ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                              : 'border-dark-outline-variant bg-[#0d1426] text-metallic-silver hover:text-white'
                          }`}
                        >
                          {f.replace(/_/g, ' ')}
                        </button>
                      )
                    )}
                  </div>
                  {filteredEvents.length === 0 ? (
                    <div className="py-12 text-center text-xs text-dark-on-surface-variant border border-dashed border-dark-outline-variant rounded-lg">
                      No events recorded for this filter yet.
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {filteredEvents.map((ev) => (
                        <div
                          key={ev.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg border border-dark-outline-variant/60 bg-[#0d1426] text-xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`px-2 py-0.5 rounded font-label text-[10px] uppercase shrink-0 ${
                                ev.type === 'error'
                                  ? 'bg-card-red/20 text-card-red'
                                  : ev.type === 'perf_warning'
                                  ? 'bg-amber-500/20 text-amber-300'
                                  : ev.type === 'goal_scored'
                                  ? 'bg-pitch-green/20 text-pitch-green'
                                  : 'bg-electric-blue/15 text-electric-blue'
                              }`}
                            >
                              {ev.type.replace(/_/g, ' ')}
                            </span>
                            <span className="font-semibold text-white truncate">{ev.label}</span>
                            <span className="text-[11px] text-dark-on-surface-variant shrink-0">
                              ({ev.displayName})
                            </span>
                          </div>
                          <span className="font-mono text-[10px] text-metallic-silver shrink-0">
                            {formatPktTime(ev.tsUtc)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-col h-[58dvh] gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_PROMPTS.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => void askAssistant(q)}
                          className="px-2.5 py-1.5 rounded border border-electric-blue/40 bg-electric-blue/10 hover:bg-electric-blue/20 text-[11px] font-label text-electric-blue cursor-pointer"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={handleClearChat}
                      className="px-2.5 py-1.5 rounded border border-white/15 bg-[#0d1426] hover:border-rose-400/60 hover:text-rose-300 text-[11px] font-label uppercase text-metallic-silver cursor-pointer shrink-0"
                    >
                      Clear Chat
                    </button>
                  </div>

                  <div className="flex-1 inner-scroll-y rounded-lg border border-dark-outline-variant bg-[#050a14] p-4 flex flex-col gap-3">
                    {messages.map((m) => (
                      <div
                        key={m.id}
                        className={`max-w-[90%] rounded-xl px-4 py-3 text-xs leading-relaxed ${
                          m.role === 'admin'
                            ? 'self-end bg-amber-500/20 border border-amber-400/40 text-amber-100'
                            : 'self-start bg-[#0d1426] border border-dark-outline-variant text-white'
                        }`}
                      >
                        <div className="whitespace-pre-line">{m.text}</div>
                        {m.metrics && m.metrics.length > 0 && (
                          <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {m.metrics.map((met) => (
                              <div
                                key={met.label}
                                className="rounded border border-dark-outline-variant/60 bg-[#080e1d] px-2.5 py-1.5"
                              >
                                <div className="text-[9px] uppercase font-label text-dark-on-surface-variant">
                                  {met.label}
                                </div>
                                <div className="font-mono text-sm font-bold text-amber-300">{met.value}</div>
                              </div>
                            ))}
                          </div>
                        )}
                        {m.recommendations && m.recommendations.length > 0 && (
                          <ul className="mt-2.5 list-disc pl-4 text-[11px] text-metallic-silver space-y-1">
                            {m.recommendations.map((rec) => (
                              <li key={rec}>{rec}</li>
                            ))}
                          </ul>
                        )}
                        <div className="mt-1.5 text-[9px] font-mono text-dark-on-surface-variant">{m.ts}</div>
                      </div>
                    ))}
                    {assistantBusy && (
                      <div className="self-start rounded-xl px-4 py-3 bg-[#0d1426] border border-amber-400/30 text-amber-200 text-xs flex items-center gap-2">
                        <span className="inline-flex gap-1" aria-hidden="true">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-bounce" />
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-bounce [animation-delay:120ms]" />
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-bounce [animation-delay:240ms]" />
                        </span>
                        <span>Thinking...</span>
                      </div>
                    )}
                    <div ref={chatEndRef} />
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void askAssistant(assistantInput);
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={assistantInput}
                      onChange={(e) => setAssistantInput(e.target.value)}
                      placeholder="Write in English or Roman Urdu... (e.g. Game ki speed kaisi hai?)"
                      className="flex-1 min-h-[44px] rounded-lg border border-dark-outline-variant bg-[#0d1426] px-3.5 py-2.5 text-xs text-white focus:border-amber-400 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={assistantBusy || !assistantInput.trim()}
                      className="min-h-[44px] px-4 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-[#080e1d] font-label text-xs font-bold uppercase cursor-pointer"
                    >
                      {assistantBusy ? '...' : 'Send'}
                    </button>
                  </form>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
