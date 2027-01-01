import React, { useState } from 'react';
import { CLUB_ORDER, CLUBS, GAME_MODES, PLAYERS, STADIUMS, WEATHER_PRESETS } from '../data/gameData';
import { OfflinePackState, UpdateCheckState } from '../hooks/usePWAInstall';
import {
  CareerSeasonState,
  ClubId,
  DifficultyLevel,
  FormationId,
  GameSettings,
  GraphicsQuality,
  MatchSelection,
  ScreenId,
} from '../types/game';
import { soundFx } from '../utils/soundFx';
import { AboutCreatorModal } from './AboutCreator';
import { IKFC27Logo } from './IKFC27Logo';

interface StartGameHubProps {
  playerName: string;
  selection: MatchSelection;
  settings: GameSettings;
  career: CareerSeasonState | null;
  offlineState: OfflinePackState;
  updateState: UpdateCheckState;
  downloadProgress: number;
  onSavePlayerName: (name: string) => void;
  onSelectClub: (clubId: ClubId) => void;
  onUpdateSelection: (patch: Partial<MatchSelection>) => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onStartMatch: () => void;
  onNavigate: (screen: ScreenId) => void;
  onInstallAppAndPack: () => Promise<void>;
  onCheckUpdates: () => Promise<unknown>;
  onBack: () => void;
}

const BASE = typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL ? import.meta.env.BASE_URL : '/ik-fc/';
const CREATOR_PHOTO_URL = `${BASE}assets/aistudio/1000127735_3a0eaad3.png`;

const FORMATIONS: FormationId[] = ['4-2-3-1', '4-3-3', '4-4-2'];
const GRAPHICS_TIERS: { id: GraphicsQuality; label: string; desc: string }[] = [
  { id: 'auto', label: 'Auto', desc: 'Device smart tuning' },
  { id: 'high', label: 'HIGH', desc: 'Full AAA lighting' },
  { id: 'medium', label: 'MEDIUM', desc: 'Balanced 60 FPS' },
  { id: 'low', label: 'LOW', desc: 'Ultra-smooth Android' },
];
const DIFFICULTIES: { id: DifficultyLevel; label: string }[] = [
  { id: 'semi_pro', label: 'Semi-Pro' },
  { id: 'world_class', label: 'World Class' },
  { id: 'legendary', label: 'Legendary' },
];
const HALF_LENGTHS: Array<{ value: 60 | 90 | 150; label: string }> = [
  { value: 60, label: '2 Min' },
  { value: 90, label: '3 Min' },
  { value: 150, label: '5 Min' },
];

/**
 * Single vertically scrollable one-finger hub page opened by START GAME.
 * Combines Complete Kickoff Match Setup, Career Mode, Special Modes, Settings,
 * Player Profile, Offline/Updates, and About Creator on ONE smooth scrollable page.
 */
export const StartGameHub: React.FC<StartGameHubProps> = ({
  playerName,
  selection,
  settings,
  career,
  offlineState,
  updateState,
  downloadProgress,
  onSavePlayerName,
  onSelectClub,
  onUpdateSelection,
  onUpdateSettings,
  onStartMatch,
  onNavigate,
  onInstallAppAndPack,
  onCheckUpdates,
  onBack,
}) => {
  const [nameDraft, setNameDraft] = useState(playerName);
  const [nameSavedFlash, setNameSavedFlash] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);

  const userClub = CLUBS[selection.userClub] ?? CLUBS.real_madrid;
  const oppId =
    selection.opponentClub && selection.opponentClub !== selection.userClub && CLUBS[selection.opponentClub]
      ? selection.opponentClub
      : selection.userClub === 'real_madrid'
      ? 'fc_barcelona'
      : 'real_madrid';
  const oppClub = CLUBS[oppId];

  const clubSquad = PLAYERS.filter((p) => p.clubId === userClub.id).slice(0, 11);

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameDraft.trim().replace(/\s+/g, ' ');
    if (cleaned.length < 2) return;
    soundFx.playClick();
    onSavePlayerName(cleaned);
    setNameSavedFlash(true);
    window.setTimeout(() => setNameSavedFlash(false), 1800);
  };

  return (
    <div className="relative z-10 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-16 flex flex-col gap-7">
      {/* Sticky Minimal Top Bar */}
      <div className="sticky top-0 z-20 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-3 bg-[#050811]/90 backdrop-blur-md border-b border-white/10 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            onBack();
          }}
          className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl border border-white/15 bg-[#0A101E] text-white/90 hover:border-[#FBBF24]/70 font-label text-xs uppercase tracking-wider cursor-pointer"
        >
          <span className="material-symbols-outlined text-lg" aria-hidden="true">
            arrow_back
          </span>
          <span>Menu</span>
        </button>

        <IKFC27Logo size="sm" />

        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            onStartMatch();
          }}
          className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#FDE68A] text-[#050811] font-display text-xs sm:text-sm font-black italic uppercase tracking-wide cursor-pointer shadow-lg"
        >
          <span className="material-symbols-outlined text-lg" aria-hidden="true">
            play_arrow
          </span>
          <span>Play</span>
        </button>
      </div>

      {/* Personalized Greeting Strip */}
      {playerName && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div>
            <p className="font-display text-lg sm:text-2xl font-black italic uppercase text-white">
              WELCOME, MR. {playerName.toUpperCase()}!
            </p>
            <p className="font-label text-[11px] uppercase tracking-[0.22em] text-[#FBBF24]">
              Configure your match below and kick off right away
            </p>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* 1. KICKOFF — COMPLETE MATCH SETUP IN ONE ORGANIZED INTERFACE     */}
      {/* ================================================================ */}
      <section className="rounded-2xl border border-[#FBBF24]/35 bg-[#0A101E]/90 p-5 sm:p-6 shadow-2xl flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-3xl text-[#FBBF24]" aria-hidden="true">
              sports_soccer
            </span>
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-black italic uppercase text-white">
                Kickoff Match Setup
              </h2>
              <p className="font-body text-xs text-[#94A3B8]">
                Teams, kits, captain, stadium, weather, difficulty &amp; match length — all in one place.
              </p>
            </div>
          </div>

          {/* Live Matchup Badge */}
          <div className="flex items-center gap-2.5 rounded-xl bg-[#050811] border border-white/15 px-3.5 py-2">
            <span
              className="w-3.5 h-3.5 rounded-full border border-white/40"
              style={{ backgroundColor: selection.homeKit === 'away' ? userClub.colors.awayPrimary : userClub.colors.homePrimary }}
            />
            <span className="font-display text-sm font-black italic text-white">{userClub.shortCode}</span>
            <span className="font-mono text-[11px] text-[#FBBF24]">VS</span>
            <span className="font-display text-sm font-black italic text-white">{oppClub.shortCode}</span>
            <span
              className="w-3.5 h-3.5 rounded-full border border-white/40"
              style={{ backgroundColor: selection.awayKit === 'away' ? oppClub.colors.awayPrimary : oppClub.colors.homePrimary }}
            />
          </div>
        </div>

        {/* Game Mode Picker */}
        <div className="flex flex-col gap-2">
          <label className="font-label text-[11px] font-bold uppercase tracking-[0.2em] text-[#CBD5E1]">
            Match Mode
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {GAME_MODES.map((m) => {
              const active = (selection.gameMode ?? 'classic_match') === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    onUpdateSelection({ gameMode: m.id });
                  }}
                  className={`p-3 rounded-xl border text-left flex items-start gap-2.5 transition-colors cursor-pointer ${
                    active
                      ? 'border-[#FBBF24] bg-[#FBBF24]/15 text-white'
                      : 'border-white/12 bg-[#050811]/70 text-[#CBD5E1] hover:border-white/30'
                  }`}
                >
                  <span className="material-symbols-outlined text-xl text-[#FBBF24] shrink-0" aria-hidden="true">
                    {m.icon}
                  </span>
                  <div className="min-w-0">
                    <div className="font-display text-sm font-black italic uppercase truncate">{m.title}</div>
                    <div className="font-body text-[11px] text-[#94A3B8] line-clamp-2">{m.subtitle}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Your Club & Opponent Club */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Home / User Club */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="font-label text-[11px] font-bold uppercase tracking-[0.2em] text-[#FBBF24]">
                Your Club
              </span>
              <div className="flex items-center gap-1.5">
                {(['home', 'away'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      onUpdateSelection({ homeKit: k });
                    }}
                    className={`px-2.5 py-1 rounded-md border font-label text-[10px] uppercase cursor-pointer ${
                      selection.homeKit === k
                        ? 'border-[#FBBF24] bg-[#FBBF24]/20 text-[#FDE68A]'
                        : 'border-white/15 text-[#94A3B8]'
                    }`}
                  >
                    {k} Kit
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {CLUB_ORDER.map((cid) => {
                const c = CLUBS[cid];
                const active = userClub.id === cid;
                return (
                  <button
                    key={cid}
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      onSelectClub(cid);
                    }}
                    className={`min-h-[48px] px-3 py-2 rounded-xl border flex items-center gap-2.5 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[#FBBF24] bg-[#FBBF24]/15 text-white'
                        : 'border-white/12 bg-[#050811]/70 text-[#CBD5E1] hover:border-white/30'
                    }`}
                  >
                    <span
                      className="w-5 h-5 rounded-full border border-white/40 shrink-0"
                      style={{
                        background: `linear-gradient(135deg, ${c.colors.homePrimary} 50%, ${c.colors.homeSecondary} 50%)`,
                      }}
                    />
                    <span className="font-display text-xs font-black italic uppercase truncate">
                      {c.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Opponent Club */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="font-label text-[11px] font-bold uppercase tracking-[0.2em] text-[#CBD5E1]">
                Opponent Club
              </span>
              <div className="flex items-center gap-1.5">
                {(['home', 'away'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      onUpdateSelection({ awayKit: k });
                    }}
                    className={`px-2.5 py-1 rounded-md border font-label text-[10px] uppercase cursor-pointer ${
                      selection.awayKit === k
                        ? 'border-[#FBBF24] bg-[#FBBF24]/20 text-[#FDE68A]'
                        : 'border-white/15 text-[#94A3B8]'
                    }`}
                  >
                    {k} Kit
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {CLUB_ORDER.filter((cid) => cid !== userClub.id).map((cid) => {
                const c = CLUBS[cid];
                const active = oppClub.id === cid;
                return (
                  <button
                    key={cid}
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      onUpdateSelection({ opponentClub: cid });
                    }}
                    className={`min-h-[48px] px-3 py-2 rounded-xl border flex items-center gap-2.5 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-sky-400 bg-sky-500/15 text-white'
                        : 'border-white/12 bg-[#050811]/70 text-[#CBD5E1] hover:border-white/30'
                    }`}
                  >
                    <span
                      className="w-5 h-5 rounded-full border border-white/40 shrink-0"
                      style={{
                        background: `linear-gradient(135deg, ${c.colors.homePrimary} 50%, ${c.colors.homeSecondary} 50%)`,
                      }}
                    />
                    <span className="font-display text-xs font-black italic uppercase truncate">
                      {c.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Squad / Captain Preview */}
        {clubSquad.length > 0 && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-label text-[11px] font-bold uppercase tracking-[0.2em] text-[#CBD5E1]">
                Squad Captain ({userClub.name})
              </span>
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  onNavigate('PLAYER_SELECTION');
                }}
                className="font-label text-[11px] uppercase text-[#FBBF24] hover:underline cursor-pointer"
              >
                Edit Full Squad →
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {clubSquad.slice(0, 6).map((pl) => {
                const isCap = selection.captainId === pl.id;
                return (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      onUpdateSelection({ captainId: pl.id });
                    }}
                    className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-xs flex items-center gap-2 cursor-pointer ${
                      isCap
                        ? 'border-[#FBBF24] bg-[#FBBF24]/20 text-white'
                        : 'border-white/12 bg-[#050811]/70 text-[#CBD5E1] hover:border-white/30'
                    }`}
                  >
                    <span className="font-mono font-bold text-[#FBBF24]">#{pl.number}</span>
                    <span className="font-semibold">{pl.shortName}</span>
                    {isCap && <span className="text-[10px] font-mono text-[#FDE68A]">(C)</span>}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Formation, Difficulty, Half Length */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="flex flex-col gap-2">
            <span className="font-label text-[11px] font-bold uppercase tracking-[0.2em] text-[#CBD5E1]">
              Formation
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {FORMATIONS.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    onUpdateSelection({ formation: f });
                  }}
                  className={`min-h-[42px] rounded-lg border font-mono text-xs font-bold cursor-pointer ${
                    selection.formation === f
                      ? 'border-[#FBBF24] bg-[#FBBF24]/20 text-[#FDE68A]'
                      : 'border-white/12 bg-[#050811]/70 text-[#CBD5E1]'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="font-label text-[11px] font-bold uppercase tracking-[0.2em] text-[#CBD5E1]">
              Difficulty
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {DIFFICULTIES.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    onUpdateSettings({ difficulty: d.id });
                  }}
                  className={`min-h-[42px] px-1.5 rounded-lg border font-label text-[11px] font-bold uppercase cursor-pointer ${
                    settings.difficulty === d.id
                      ? 'border-[#FBBF24] bg-[#FBBF24]/20 text-[#FDE68A]'
                      : 'border-white/12 bg-[#050811]/70 text-[#CBD5E1]'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="font-label text-[11px] font-bold uppercase tracking-[0.2em] text-[#CBD5E1]">
              Match Length
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {HALF_LENGTHS.map((h) => (
                <button
                  key={h.value}
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    onUpdateSettings({ halfDurationSeconds: h.value });
                  }}
                  className={`min-h-[42px] rounded-lg border font-mono text-xs font-bold cursor-pointer ${
                    settings.halfDurationSeconds === h.value
                      ? 'border-[#FBBF24] bg-[#FBBF24]/20 text-[#FDE68A]'
                      : 'border-white/12 bg-[#050811]/70 text-[#CBD5E1]'
                  }`}
                >
                  {h.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Stadium & Weather */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-2">
            <span className="font-label text-[11px] font-bold uppercase tracking-[0.2em] text-[#CBD5E1]">
              Stadium
            </span>
            <div className="grid grid-cols-1 gap-1.5">
              {STADIUMS.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    onUpdateSelection({ stadiumId: st.id });
                  }}
                  className={`min-h-[44px] px-3.5 py-2 rounded-lg border flex items-center justify-between text-left cursor-pointer ${
                    selection.stadiumId === st.id
                      ? 'border-[#FBBF24] bg-[#FBBF24]/15 text-white'
                      : 'border-white/12 bg-[#050811]/70 text-[#CBD5E1]'
                  }`}
                >
                  <span className="font-display text-xs font-black italic uppercase">{st.name}</span>
                  <span className="font-mono text-[10px] text-[#94A3B8]">{st.city}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="font-label text-[11px] font-bold uppercase tracking-[0.2em] text-[#CBD5E1]">
              Weather &amp; Lighting
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {WEATHER_PRESETS.map((w) => {
                const active = (selection.weatherOverride ?? 'auto') === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      onUpdateSelection({ weatherOverride: w.id });
                    }}
                    className={`min-h-[44px] px-2.5 py-2 rounded-lg border flex items-center justify-center gap-1.5 text-xs cursor-pointer ${
                      active
                        ? 'border-[#FBBF24] bg-[#FBBF24]/15 text-[#FDE68A]'
                        : 'border-white/12 bg-[#050811]/70 text-[#CBD5E1]'
                    }`}
                  >
                    <span className="material-symbols-outlined text-base" aria-hidden="true">
                      {w.icon}
                    </span>
                    <span className="font-label uppercase text-[10px]">{w.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* GIANT PLAY KICKOFF BUTTON */}
        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            onStartMatch();
          }}
          className="w-full min-h-[60px] px-6 py-4 rounded-2xl bg-gradient-to-r from-[#F59E0B] via-[#FDE68A] to-white text-[#050811] flex items-center justify-center gap-3 font-display text-xl sm:text-2xl font-black italic uppercase tracking-wider shadow-[0_14px_40px_rgba(251,191,36,0.3)] hover:scale-[1.01] active:scale-[0.99] transition-transform cursor-pointer"
        >
          <span className="material-symbols-outlined text-3xl text-[#92400E]" aria-hidden="true">
            play_arrow
          </span>
          <span>PLAY KICKOFF</span>
        </button>
      </section>

      {/* ================================================================ */}
      {/* 2. CAREER MODE & QUICK MODES                                     */}
      {/* ================================================================ */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            onNavigate('CAREER');
          }}
          className="rounded-2xl border border-white/15 hover:border-[#FBBF24]/70 bg-[#0A101E]/88 p-5 text-left flex items-center justify-between gap-4 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3.5">
            <span className="material-symbols-outlined text-3xl text-[#FBBF24]" aria-hidden="true">
              emoji_events
            </span>
            <div>
              <h3 className="font-display text-xl font-black italic uppercase text-white">
                Career Mode
              </h3>
              <p className="font-body text-xs text-[#94A3B8]">
                {career?.started
                  ? `Season ${career.seasonNumber} in progress • ${CLUBS[career.userClub]?.name ?? ''}`
                  : 'Manage your club across a full league season & win trophies'}
              </p>
            </div>
          </div>
          <span className="material-symbols-outlined text-[#FBBF24]" aria-hidden="true">
            chevron_right
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            onNavigate('TEAM_SELECTION');
          }}
          className="rounded-2xl border border-white/15 hover:border-[#FBBF24]/70 bg-[#0A101E]/88 p-5 text-left flex items-center justify-between gap-4 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3.5">
            <span className="material-symbols-outlined text-3xl text-sky-400" aria-hidden="true">
              shield
            </span>
            <div>
              <h3 className="font-display text-xl font-black italic uppercase text-white">
                Detailed Clubs &amp; Kits
              </h3>
              <p className="font-body text-xs text-[#94A3B8]">
                Inspect full ratings, managers, formations &amp; jersey details
              </p>
            </div>
          </div>
          <span className="material-symbols-outlined text-sky-400" aria-hidden="true">
            chevron_right
          </span>
        </button>
      </section>

      {/* ================================================================ */}
      {/* 3. GRAPHICS, AUDIO & GAMEPLAY SETTINGS (INLINE)                  */}
      {/* ================================================================ */}
      <section className="rounded-2xl border border-white/15 bg-[#0A101E]/90 p-5 sm:p-6 flex flex-col gap-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-2xl text-[#FBBF24]" aria-hidden="true">
              tune
            </span>
            <h2 className="font-display text-xl sm:text-2xl font-black italic uppercase text-white">
              Graphics &amp; Game Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              onNavigate('SETTINGS');
            }}
            className="font-label text-[11px] uppercase text-[#FBBF24] hover:underline cursor-pointer"
          >
            All Settings →
          </button>
        </div>

        {/* Graphics Profiles: Auto / HIGH / MEDIUM / LOW */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {GRAPHICS_TIERS.map((g) => {
            const active = settings.graphicsQuality === g.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  onUpdateSettings({ graphicsQuality: g.id });
                }}
                className={`p-3 rounded-xl border text-left cursor-pointer ${
                  active
                    ? 'border-[#FBBF24] bg-[#FBBF24]/18 text-white'
                    : 'border-white/12 bg-[#050811]/70 text-[#CBD5E1]'
                }`}
              >
                <div className="font-display text-sm font-black italic uppercase">{g.label}</div>
                <div className="font-body text-[11px] text-[#94A3B8]">{g.desc}</div>
              </button>
            );
          })}
        </div>

        {/* Quick Toggles */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[
            {
              label: 'Sound FX',
              on: settings.soundEnabled,
              toggle: () => onUpdateSettings({ soundEnabled: !settings.soundEnabled }),
            },
            {
              label: 'Music',
              on: settings.musicEnabled ?? true,
              toggle: () => onUpdateSettings({ musicEnabled: !(settings.musicEnabled ?? true) }),
            },
            {
              label: 'VAR Review',
              on: settings.varEnabled,
              toggle: () => onUpdateSettings({ varEnabled: !settings.varEnabled }),
            },
            {
              label: 'Goal Replays',
              on: settings.slowMoReplayEnabled,
              toggle: () => onUpdateSettings({ slowMoReplayEnabled: !settings.slowMoReplayEnabled }),
            },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                soundFx.playClick();
                item.toggle();
              }}
              className={`min-h-[44px] px-3 py-2 rounded-xl border flex items-center justify-between text-xs font-label uppercase cursor-pointer ${
                item.on
                  ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                  : 'border-white/12 bg-[#050811]/70 text-[#94A3B8]'
              }`}
            >
              <span>{item.label}</span>
              <span className="font-mono font-bold">{item.on ? 'ON' : 'OFF'}</span>
            </button>
          ))}
        </div>
      </section>

      {/* ================================================================ */}
      {/* 4. PLAYER PROFILE, OFFLINE STATUS & ABOUT CREATOR                */}
      {/* ================================================================ */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Player Name Update */}
        <form
          onSubmit={handleSaveName}
          className="rounded-2xl border border-white/15 bg-[#0A101E]/88 p-5 flex flex-col gap-3"
        >
          <span className="font-label text-[11px] font-bold uppercase tracking-[0.2em] text-[#FBBF24]">
            Player Profile
          </span>
          <input
            type="text"
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            maxLength={28}
            placeholder="Your player name"
            className="w-full min-h-[42px] rounded-lg border border-white/15 bg-[#050811] px-3 text-sm text-white focus:border-[#FBBF24] focus:outline-none"
          />
          <button
            type="submit"
            className="min-h-[40px] rounded-lg bg-[#FBBF24]/20 border border-[#FBBF24]/50 text-[#FDE68A] font-label text-xs font-bold uppercase cursor-pointer"
          >
            {nameSavedFlash ? 'Saved!' : 'Update Name'}
          </button>
        </form>

        {/* Offline Pack & Updates */}
        <div className="rounded-2xl border border-white/15 bg-[#0A101E]/88 p-5 flex flex-col justify-between gap-3">
          <div>
            <span className="font-label text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-400">
              Offline &amp; Updates
            </span>
            <p className="mt-1.5 font-body text-xs text-[#CBD5E1]">
              {offlineState === 'ready'
                ? 'IK FC 27 IS READY TO PLAY OFFLINE!'
                : offlineState === 'downloading'
                ? `Downloading offline pack... ${downloadProgress}%`
                : 'Download the complete game pack to play without internet.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {offlineState !== 'ready' && (
              <button
                type="button"
                onClick={() => void onInstallAppAndPack()}
                className="flex-1 min-h-[40px] px-3 rounded-lg bg-[#FBBF24] text-[#050811] font-label text-[11px] font-bold uppercase cursor-pointer"
              >
                Install App
              </button>
            )}
            <button
              type="button"
              onClick={() => void onCheckUpdates()}
              className="flex-1 min-h-[40px] px-3 rounded-lg border border-white/20 text-white font-label text-[11px] uppercase cursor-pointer"
            >
              {updateState === 'checking' ? 'Checking...' : 'Check Updates'}
            </button>
          </div>
        </div>

        {/* About Creator — Original Unchanged Photo */}
        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            setAboutOpen(true);
          }}
          className="rounded-2xl border border-white/15 hover:border-[#FBBF24]/60 bg-[#0A101E]/88 p-5 flex items-center gap-3.5 text-left transition-colors cursor-pointer"
        >
          <img
            src={CREATOR_PHOTO_URL}
            alt="Ibrahim Klasra — Creator of IK FC 27"
            className="w-16 h-16 rounded-xl object-cover object-top border border-[#FBBF24]/50 shrink-0"
          />
          <div className="min-w-0">
            <span className="font-label text-[10px] font-bold uppercase tracking-[0.2em] text-[#FBBF24]">
              Creator &amp; Owner
            </span>
            <h3 className="font-display text-lg font-black italic uppercase text-white truncate">
              Ibrahim Klasra
            </h3>
            <p className="font-body text-[11px] text-[#94A3B8]">Tap to view About section</p>
          </div>
        </button>
      </section>

      <AboutCreatorModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </div>
  );
};
