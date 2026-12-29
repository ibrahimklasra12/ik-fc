import React, { useState } from 'react';
import { CLUB_ORDER, CLUBS, PLAYERS } from '../data/gameData';
import { ClubId, MatchSelection, PlayerProfile } from '../types/game';
import { soundFx } from '../utils/soundFx';

interface PlayerSelectionProps {
  selection: MatchSelection;
  onUpdateSelection: (patch: Partial<MatchSelection>) => void;
  onBack: () => void;
}

export const PlayerSelection: React.FC<PlayerSelectionProps> = ({
  selection,
  onUpdateSelection,
  onBack,
}) => {
  const [clubFilter, setClubFilter] = useState<'all' | ClubId>('all');
  const [focusedId, setFocusedId] = useState<string>(selection.captainId || 'ronaldo');

  const filteredPlayers = PLAYERS.filter((p) => clubFilter === 'all' || p.clubId === clubFilter);
  const focusedPlayer: PlayerProfile =
    PLAYERS.find((p) => p.id === focusedId) ?? PLAYERS[0];
  const focusedClub = CLUBS[focusedPlayer.clubId];

  const handleSetCaptain = (player: PlayerProfile) => {
    soundFx.playConfirm();
    onUpdateSelection({
      captainId: player.id,
      userClub: player.clubId,
      featuredSuperstar: player.id === 'messi' ? 'messi' : player.id === 'ronaldo' ? 'ronaldo' : selection.featuredSuperstar,
    });
  };

  const statRows: { key: keyof PlayerProfile['stats']; label: string }[] = [
    { key: 'pac', label: 'Pace' },
    { key: 'sho', label: 'Shooting' },
    { key: 'dri', label: 'Dribbling' },
    { key: 'pas', label: 'Passing' },
    { key: 'def', label: 'Defending' },
    { key: 'phy', label: 'Physical' },
  ];

  return (
    <main className="relative z-10 flex-1 w-full px-4 sm:px-page-margin py-gutter-lg grid grid-cols-12 gap-gutter-lg lg:gap-gutter-xl items-stretch">
      {/* Left: Roster Browser */}
      <section className="col-span-12 lg:col-span-7 rounded-lg bg-dark-surface-container/95 border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div>
            <span className="font-label text-label-sm text-electric-blue uppercase tracking-widest">
              IKFC 2027 • 8 Clubs (80 Players)
            </span>
            <h2 className="font-headline text-headline-md text-dark-on-surface uppercase">
              Player Selection
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-dark-surface-container-lowest rounded border border-dark-outline-variant">
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                setClubFilter('all');
              }}
              className={`px-2.5 py-1 rounded-sm font-label text-[11px] uppercase cursor-pointer transition-colors whitespace-nowrap ${
                clubFilter === 'all'
                  ? 'bg-electric-blue text-dark-on-primary-container'
                  : 'text-dark-on-surface-variant hover:text-dark-on-surface'
              }`}
            >
              All
            </button>
            {CLUB_ORDER.map((cid) => (
              <button
                key={cid}
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  setClubFilter(cid);
                }}
                className={`px-2.5 py-1 rounded-sm font-mono text-[11px] uppercase cursor-pointer transition-colors whitespace-nowrap ${
                  clubFilter === cid
                    ? 'bg-electric-blue text-dark-on-primary-container font-bold'
                    : 'text-dark-on-surface-variant hover:text-dark-on-surface'
                }`}
              >
                {CLUBS[cid].shortCode}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm overflow-y-auto max-h-[460px] pr-1">
          {filteredPlayers.map((player) => {
            const isFocused = player.id === focusedPlayer.id;
            const isCaptain = player.id === selection.captainId;
            return (
              <button
                key={player.id}
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  setFocusedId(player.id);
                }}
                className={`text-left rounded-md p-gutter-md flex items-center justify-between gap-gutter-sm transition-colors cursor-pointer ${
                  isFocused
                    ? 'bg-dark-surface-container-high border-2 border-electric-blue'
                    : 'bg-dark-surface-container-low border border-dark-outline-variant hover:border-electric-blue'
                }`}
              >
                <div className="flex items-center gap-gutter-md min-w-0">
                  <div className="w-11 h-11 rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex flex-col items-center justify-center shrink-0">
                    <span className="font-mono text-title-md text-electric-blue tabular-nums leading-none">
                      {player.ovr}
                    </span>
                    <span className="font-label text-[10px] text-metallic-silver uppercase">
                      {player.position}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="font-title text-title-md text-dark-on-surface truncate">
                      {player.name}
                    </div>
                    <div className="font-label text-label-sm text-dark-on-surface-variant uppercase truncate">
                      #{player.number} • {CLUBS[player.clubId].shortCode}
                      {isCaptain ? ' • CAPTAIN' : ''}
                    </div>
                  </div>
                </div>
                <span className="material-symbols-outlined text-metallic-silver shrink-0" aria-hidden="true">
                  chevron_right
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Right: Focused Player Telemetry */}
      <section className="col-span-12 lg:col-span-5 rounded-lg bg-dark-surface-container/95 border border-electric-blue/60 p-gutter-lg flex flex-col justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-md">
          <div className="flex items-start justify-between gap-gutter-sm">
            <div>
              <span className="font-label text-label-sm text-electric-blue uppercase tracking-widest">
                {focusedClub.name} • #{focusedPlayer.number}
              </span>
              <h3 className="font-display text-headline-lg text-dark-on-surface uppercase italic tracking-tight">
                {focusedPlayer.name}
              </h3>
              <p className="font-body text-body-md text-dark-on-surface-variant">
                {focusedPlayer.position} · {focusedPlayer.nationality} · Preferred: {focusedPlayer.preferredFoot}
              </p>
            </div>
            <div className="px-gutter-md py-gutter-sm rounded-sm bg-electric-blue text-dark-on-primary-container font-mono text-headline-md tabular-nums">
              {focusedPlayer.ovr}
            </div>
          </div>

          <div className="rounded-md bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md flex items-center justify-between">
            <span className="font-label text-label-sm text-dark-on-surface-variant uppercase">
              Signature Goal Celebration
            </span>
            <span className="font-title text-title-md text-dark-primary">
              {focusedPlayer.signatureCelebration}
            </span>
          </div>

          <div className="flex flex-col gap-gutter-sm">
            {statRows.map(({ key, label }) => {
              const val = focusedPlayer.stats[key];
              return (
                <div key={key} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-xs font-label uppercase">
                    <span className="text-dark-on-surface-variant">{label}</span>
                    <span className="font-mono text-sm text-dark-on-surface tabular-nums">{val}</span>
                  </div>
                  <div className="h-2 w-full rounded-sm bg-dark-surface-container-lowest overflow-hidden">
                    <div
                      className={`h-full transition-all duration-200 ${
                        val >= 90 ? 'bg-electric-blue' : val >= 80 ? 'bg-pitch-green' : 'bg-metallic-silver'
                      }`}
                      style={{ width: `${val}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-gutter-sm pt-2">
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              onBack();
            }}
            className="px-gutter-lg py-gutter-md rounded bg-dark-surface-container-high border border-dark-outline-variant text-dark-on-surface font-label text-label-lg uppercase hover:border-electric-blue cursor-pointer"
          >
            Back
          </button>
          <button
            type="button"
            onClick={() => handleSetCaptain(focusedPlayer)}
            className="flex-1 inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-md rounded bg-electric-blue text-dark-on-primary-container font-headline text-title-md uppercase hover:brightness-110 cursor-pointer"
          >
            <span className="material-symbols-outlined" aria-hidden="true">star</span>
            <span>
              {selection.captainId === focusedPlayer.id
                ? 'Active Match Captain'
                : `Set ${focusedPlayer.shortName} as Captain`}
            </span>
          </button>
        </div>
      </section>
    </main>
  );
};
