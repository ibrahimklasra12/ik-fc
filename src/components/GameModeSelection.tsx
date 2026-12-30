import React, { useState } from 'react';
import { CLUBS, STITCH_IMAGES, STADIUMS } from '../data/gameData';
import { CareerSeasonState, GameModeId, MatchSelection, ScreenId } from '../types/game';
import { soundFx } from '../utils/soundFx';

interface GameModeSelectionProps {
  selection: MatchSelection;
  career: CareerSeasonState | null;
  onUpdateSelection: (patch: Partial<MatchSelection>) => void;
  onNavigate: (screen: ScreenId) => void;
  onStartMatch: () => void;
  onBack: () => void;
}

export const GameModeSelection: React.FC<GameModeSelectionProps> = ({
  selection,
  career,
  onUpdateSelection,
  onNavigate,
  onStartMatch,
  onBack,
}) => {
  const [imgErr, setImgErr] = useState<Record<string, boolean>>({});
  const homeClub = CLUBS[selection.userClub] ?? CLUBS.real_madrid;
  const awayClub =
    selection.opponentClub && CLUBS[selection.opponentClub]
      ? CLUBS[selection.opponentClub]
      : CLUBS[selection.userClub === 'real_madrid' ? 'fc_barcelona' : 'real_madrid'];
  const stadium = STADIUMS.find((s) => s.id === selection.stadiumId) ?? STADIUMS[0];

  const launchMode = (mode: GameModeId) => {
    soundFx.playClick();
    onUpdateSelection({ gameMode: mode });
    onStartMatch();
  };

  const playedFixtures = career ? career.fixtures.filter((f) => f.played).length : 0;

  return (
    <main className="relative z-10 w-full max-w-7xl mx-auto flex-1 px-4 sm:px-8 py-6 sm:py-8 flex flex-col gap-6 scroll-surface">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2 text-[#FBBF24] font-label text-xs font-bold uppercase tracking-[0.26em]">
            <span>IK FC 27</span>
            <span className="text-white/30">•</span>
            <span className="text-[#CBD5E1]">Mode Select</span>
          </div>
          <h2 className="font-display text-3xl sm:text-5xl font-black italic uppercase tracking-tight text-white">
            Choose Your Game Mode
          </h2>
          <p className="font-body text-sm text-[#94A3B8] max-w-xl">
            Jump into a live matchday clash, lead your club through a full season, or customize squads and stadiums first.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            onBack();
          }}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg bg-[#0F172A]/85 border border-white/15 hover:border-[#FBBF24] text-white font-label text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-lg" aria-hidden="true">
            arrow_back
          </span>
          <span>Back to Menu</span>
        </button>
      </div>

      {/* Primary Featured Modes: Kick-Off & Career */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* KICK-OFF MATCH (Hero Card) */}
        <article className="lg:col-span-7 relative rounded-xl overflow-hidden border border-[#FBBF24]/50 bg-[#0A101E] flex flex-col justify-between min-h-[280px] sm:min-h-[320px] shadow-[0_20px_50px_rgba(0,0,0,0.65)] group">
          {!imgErr.kickoff && (
            <img
              src={STITCH_IMAGES.stadiumNightBg}
              alt="Floodlit football stadium pitch ready for kick-off"
              onError={() => setImgErr((p) => ({ ...p, kickoff: true }))}
              className="absolute inset-0 w-full h-full object-cover object-center opacity-55 transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#050811] via-[#050811]/72 to-[#050811]/25" />

          <div className="relative z-10 p-6 flex items-start justify-between gap-4">
            <span className="font-label text-[11px] font-bold uppercase tracking-[0.24em] text-[#FBBF24]">
              Primary Matchday
            </span>
            <span className="font-mono text-xs text-[#CBD5E1] uppercase">
              {homeClub.shortCode} vs {awayClub.shortCode}
            </span>
          </div>

          <div className="relative z-10 p-6 flex flex-col gap-4">
            <div>
              <h3 className="font-display text-3xl sm:text-4xl font-black italic uppercase tracking-tight text-white">
                Kick-Off Match
              </h3>
              <p className="mt-1.5 font-body text-sm text-[#CBD5E1] max-w-lg">
                Play {homeClub.name} vs {awayClub.name} at {stadium.name}. Full 3D pitch, manual player switching, smart teammate AI, and slow-motion replays.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => launchMode('classic_match')}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-7 py-3 rounded-lg bg-gradient-to-r from-[#FBBF24] via-[#FDE047] to-[#F59E0B] text-[#050811] font-display text-sm font-black italic uppercase tracking-wider shadow-[0_8px_28px_rgba(245,158,11,0.35)] hover:brightness-105 active:scale-[0.99] transition-transform cursor-pointer whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-xl" aria-hidden="true">
                  sports_soccer
                </span>
                <span>Play Now</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  onNavigate('TEAM_SELECTION');
                }}
                className="inline-flex items-center gap-1.5 min-h-[48px] px-4 py-3 rounded-lg bg-[#0F172A]/85 border border-white/20 hover:border-white/50 text-white font-label text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Teams &amp; Kits</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  onNavigate('STADIUM_SELECTION');
                }}
                className="inline-flex items-center gap-1.5 min-h-[48px] px-4 py-3 rounded-lg bg-[#0F172A]/85 border border-white/20 hover:border-white/50 text-white font-label text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Stadium</span>
              </button>
            </div>
          </div>
        </article>

        {/* CAREER MODE */}
        <article className="lg:col-span-5 relative rounded-xl overflow-hidden border border-white/15 hover:border-white/40 bg-[#0A101E] flex flex-col justify-between min-h-[280px] sm:min-h-[320px] shadow-[0_20px_50px_rgba(0,0,0,0.65)] transition-colors group">
          {!imgErr.career && (
            <img
              src={STITCH_IMAGES.ronaldoHero}
              alt="Star footballer under stadium lights in Career Mode"
              onError={() => setImgErr((p) => ({ ...p, career: true }))}
              className="absolute inset-0 w-full h-full object-cover object-top opacity-45 transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#050811] via-[#050811]/78 to-[#050811]/25" />

          <div className="relative z-10 p-6 flex items-start justify-between gap-4">
            <span className="font-label text-[11px] font-bold uppercase tracking-[0.24em] text-[#CBD5E1]">
              Full Season
            </span>
            {career && (
              <span className="font-mono text-xs text-[#FBBF24]">
                S{career.seasonNumber} • {playedFixtures}/{career.fixtures.length}
              </span>
            )}
          </div>

          <div className="relative z-10 p-6 flex flex-col gap-4">
            <div>
              <h3 className="font-display text-3xl font-black italic uppercase tracking-tight text-white">
                Career Mode
              </h3>
              <p className="mt-1.5 font-body text-sm text-[#CBD5E1]">
                {career
                  ? `Continue managing ${CLUBS[career.userClub]?.name ?? 'your club'} in Season ${career.seasonNumber}. Saved automatically on this device.`
                  : 'Manage league standings, fixtures, top scorers, and trophies across a full championship season.'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onNavigate('CAREER');
              }}
              className="w-fit inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-lg bg-white text-[#050811] font-display text-sm font-black italic uppercase tracking-wider hover:bg-[#E2E8F0] active:scale-[0.99] transition-transform cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-xl" aria-hidden="true">
                emoji_events
              </span>
              <span>{career ? 'Continue Career' : 'Start Career'}</span>
            </button>
          </div>
        </article>
      </div>

      {/* Secondary Row: Challenges (Coming Soon), Training Mode (Coming Soon), More Game Modes */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* CHALLENGES — Clearly Marked Coming Soon */}
        <article className="relative rounded-xl overflow-hidden border border-white/10 bg-[#0B1120]/90 p-6 flex flex-col justify-between min-h-[190px]">
          <div className="flex items-start justify-between gap-3">
            <span className="material-symbols-outlined text-3xl text-white/35" aria-hidden="true">
              military_tech
            </span>
            <span className="font-label text-[11px] font-bold uppercase tracking-[0.2em] text-[#FBBF24]">
              Coming Soon
            </span>
          </div>
          <div className="mt-6">
            <h3 className="font-display text-2xl font-black italic uppercase text-white/80">
              Challenges
            </h3>
            <p className="mt-1 font-body text-sm text-[#94A3B8]">
              Weekly match scenarios and comeback drills are scheduled for a future IK FC 27 update.
            </p>
          </div>
        </article>

        {/* TRAINING MODE — Clearly Marked Coming Soon */}
        <article className="relative rounded-xl overflow-hidden border border-white/10 bg-[#0B1120]/90 p-6 flex flex-col justify-between min-h-[190px]">
          <div className="flex items-start justify-between gap-3">
            <span className="material-symbols-outlined text-3xl text-white/35" aria-hidden="true">
              fitness_center
            </span>
            <span className="font-label text-[11px] font-bold uppercase tracking-[0.2em] text-[#FBBF24]">
              Coming Soon
            </span>
          </div>
          <div className="mt-6">
            <h3 className="font-display text-2xl font-black italic uppercase text-white/80">
              Training Mode
            </h3>
            <p className="mt-1 font-body text-sm text-[#94A3B8]">
              Dedicated open pitch practice arena for dribbling, shooting, and passing mastery.
            </p>
          </div>
        </article>

        {/* MORE GAME MODES — Working existing special modes */}
        <article className="relative rounded-xl overflow-hidden border border-white/15 bg-[#0B1120]/95 p-6 flex flex-col justify-between min-h-[190px]">
          {!imgErr.more && (
            <img
              src={STITCH_IMAGES.messiHero}
              alt="Star footballer showcasing special match modes"
              onError={() => setImgErr((p) => ({ ...p, more: true }))}
              className="absolute inset-0 w-full h-full object-cover object-top opacity-20 pointer-events-none"
            />
          )}
          <div className="relative z-10 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-3">
              <span className="material-symbols-outlined text-3xl text-[#FBBF24]" aria-hidden="true">
                bolt
              </span>
              <span className="font-label text-[11px] font-bold uppercase tracking-[0.2em] text-[#CBD5E1]">
                Special Modes
              </span>
            </div>
            <div>
              <h3 className="font-display text-2xl font-black italic uppercase text-white">
                More Game Modes
              </h3>
              <p className="mt-1 font-body text-xs text-[#CBD5E1]">
                Jump straight into superstar spotlight play or attacking set-piece drills.
              </p>
            </div>
          </div>

          <div className="relative z-10 mt-4 flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={() => launchMode('ronaldo_superstar')}
              className="flex-1 min-h-[44px] px-3 py-2 rounded-lg bg-[#1E293B]/90 hover:bg-[#334155] border border-white/15 text-white font-label text-[11px] font-bold uppercase tracking-wider cursor-pointer transition-colors"
            >
              Superstar Mode
            </button>
            <button
              type="button"
              onClick={() => launchMode('free_kick_challenge')}
              className="flex-1 min-h-[44px] px-3 py-2 rounded-lg bg-[#1E293B]/90 hover:bg-[#334155] border border-white/15 text-white font-label text-[11px] font-bold uppercase tracking-wider cursor-pointer transition-colors"
            >
              Set Pieces
            </button>
          </div>
        </article>
      </div>

      {/* Squad & Lineup Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-white/10">
        <div className="text-xs font-label uppercase tracking-wider text-[#94A3B8]">
          Match Setup: <span className="text-white">{homeClub.name}</span> vs{' '}
          <span className="text-white">{awayClub.name}</span> • {selection.formation} • {stadium.name}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              onNavigate('PLAYER_SELECTION');
            }}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-[#0F172A] border border-white/15 hover:border-white/40 text-[#CBD5E1] hover:text-white font-label text-xs uppercase tracking-wider cursor-pointer transition-colors"
          >
            Select Players
          </button>
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              onNavigate('SETTINGS');
            }}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-[#0F172A] border border-white/15 hover:border-white/40 text-[#CBD5E1] hover:text-white font-label text-xs uppercase tracking-wider cursor-pointer transition-colors"
          >
            Match Settings
          </button>
        </div>
      </div>
    </main>
  );
};
