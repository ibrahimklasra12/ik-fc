import React, { useState } from 'react';
import { CLUB_ORDER, CLUBS, PLAYERS } from '../data/gameData';
import { ClubId, FormationId, KitVariant, MatchSelection, PlayerProfile } from '../types/game';
import { soundFx } from '../utils/soundFx';

interface TeamSelectionProps {
  selection: MatchSelection;
  onUpdateSelection: (patch: Partial<MatchSelection>) => void;
  onStartMatch: () => void;
  onBack: () => void;
}

const FORMATIONS: { id: FormationId; label: string; style: string; nodes: { x: number; y: number; label: string }[] }[] = [
  {
    id: '4-2-3-1',
    label: '4-2-3-1 Counter',
    style: 'Explosive wing transition with central playmaker',
    nodes: [
      { x: 10, y: 50, label: 'GK' },
      { x: 28, y: 22, label: 'LB' },
      { x: 28, y: 78, label: 'CB' },
      { x: 48, y: 38, label: 'CDM' },
      { x: 48, y: 65, label: 'CAM' },
      { x: 72, y: 25, label: 'LW' },
      { x: 80, y: 65, label: 'ST' },
    ],
  },
  {
    id: '4-3-3',
    label: '4-3-3 Tiki-Taka',
    style: 'High possession triangles and inverted wingers',
    nodes: [
      { x: 10, y: 50, label: 'GK' },
      { x: 27, y: 50, label: 'CB' },
      { x: 46, y: 26, label: 'CM' },
      { x: 46, y: 50, label: 'CDM' },
      { x: 46, y: 74, label: 'CM' },
      { x: 75, y: 24, label: 'RW' },
      { x: 78, y: 64, label: 'ST' },
    ],
  },
  {
    id: '4-4-2',
    label: '4-4-2 Classic',
    style: 'Balanced two-bank defense and dual strikers',
    nodes: [
      { x: 10, y: 50, label: 'GK' },
      { x: 28, y: 32, label: 'CB' },
      { x: 28, y: 68, label: 'CB' },
      { x: 52, y: 22, label: 'LM' },
      { x: 52, y: 78, label: 'RM' },
      { x: 77, y: 36, label: 'ST' },
      { x: 77, y: 64, label: 'ST' },
    ],
  },
];

function getClubLineupAndBench(clubId: ClubId, customIds?: string[]) {
  const squad = PLAYERS.filter((p) => p.clubId === clubId);
  const gk = squad.find((p) => p.role === 'GK') ?? squad[0];
  const defaultStarters = [
    gk,
    ...squad.filter((p) => p.id !== gk.id).slice(0, 6),
  ];

  let starters: PlayerProfile[] = defaultStarters;
  if (customIds && customIds.length >= 7) {
    const resolved = customIds
      .map((id) => squad.find((p) => p.id === id))
      .filter((p): p is PlayerProfile => !!p);
    if (resolved.length === 7 && resolved.some((p) => p.role === 'GK')) {
      starters = resolved;
    }
  }

  const starterIdSet = new Set(starters.map((p) => p.id));
  const bench = squad.filter((p) => !starterIdSet.has(p.id));
  return { starters, bench };
}

export const TeamSelection: React.FC<TeamSelectionProps> = ({
  selection,
  onUpdateSelection,
  onStartMatch,
  onBack,
}) => {
  const [swapCandidateId, setSwapCandidateId] = useState<string | null>(null);
  const userClub = CLUBS[selection.userClub];
  const { starters, bench } = getClubLineupAndBench(selection.userClub, selection.userLineupIds);
  const activeFormation = FORMATIONS.find((f) => f.id === selection.formation) ?? FORMATIONS[0];

  const handleSelectClub = (clubId: ClubId) => {
    soundFx.playConfirm();
    setSwapCandidateId(null);
    const clubCfg = CLUBS[clubId];
    const clubStar = clubId === 'fc_barcelona' ? 'messi' : 'ronaldo';
    const nextOpp: ClubId =
      selection.opponentClub && selection.opponentClub !== clubId
        ? selection.opponentClub
        : clubId === 'real_madrid'
        ? 'fc_barcelona'
        : 'real_madrid';
    const { starters: nextStarters } = getClubLineupAndBench(clubId);
    onUpdateSelection({
      userClub: clubId,
      opponentClub: nextOpp,
      featuredSuperstar: clubStar,
      captainId: clubId === 'real_madrid' ? 'ronaldo' : clubId === 'fc_barcelona' ? 'messi' : clubCfg.captainId,
      formation: clubCfg.defaultFormation,
      userLineupIds: nextStarters.map((p) => p.id),
    });
  };

  const handleSelectOpponent = (oppId: ClubId) => {
    if (oppId === selection.userClub) return;
    soundFx.playClick();
    onUpdateSelection({ opponentClub: oppId });
  };

  const handleKitToggle = (kit: KitVariant) => {
    soundFx.playClick();
    onUpdateSelection({ homeKit: kit });
  };

  const handlePlayerSwapClick = (player: PlayerProfile) => {
    if (player.role === 'GK') return; // GK remains fixed for position safety
    soundFx.playClick();
    if (!swapCandidateId) {
      setSwapCandidateId(player.id);
      return;
    }
    if (swapCandidateId === player.id) {
      setSwapCandidateId(null);
      return;
    }

    const firstIsStarter = starters.some((s) => s.id === swapCandidateId);
    const secondIsStarter = starters.some((s) => s.id === player.id);

    if (firstIsStarter !== secondIsStarter) {
      const starterId = firstIsStarter ? swapCandidateId : player.id;
      const benchId = firstIsStarter ? player.id : swapCandidateId;
      const nextIds = starters.map((s) => (s.id === starterId ? benchId : s.id));
      const updatedCaptain = selection.captainId === starterId ? benchId : selection.captainId;
      onUpdateSelection({ userLineupIds: nextIds, captainId: updatedCaptain });
      soundFx.playConfirm();
    } else if (firstIsStarter && secondIsStarter) {
      // Reorder two starters on tactical shape
      const idxA = starters.findIndex((s) => s.id === swapCandidateId);
      const idxB = starters.findIndex((s) => s.id === player.id);
      if (idxA > 0 && idxB > 0) {
        const nextIds = starters.map((s) => s.id);
        [nextIds[idxA], nextIds[idxB]] = [nextIds[idxB], nextIds[idxA]];
        onUpdateSelection({ userLineupIds: nextIds });
        soundFx.playConfirm();
      }
    }
    setSwapCandidateId(null);
  };

  // Pitch node mapping expects GK at node 0 and outfield ordered forward-to-back like MatchEngine
  const gkPlayer = starters.find((p) => p.role === 'GK') ?? starters[0];
  const outfieldStarters = starters.filter((p) => p.id !== gkPlayer.id).slice().reverse();
  const pitchMappedPlayers = [gkPlayer, ...outfieldStarters];

  return (
    <main className="relative z-10 flex-1 w-full px-4 sm:px-page-margin py-gutter-lg grid grid-cols-12 gap-gutter-lg lg:gap-gutter-xl items-stretch">
      {/* Left: Club Choice & Kit */}
      <section className="col-span-12 lg:col-span-5 flex flex-col justify-between gap-gutter-md">
        <div className="rounded-lg bg-dark-surface-container/95 border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm text-electric-blue uppercase tracking-widest">
              IKFC 2027 • 8 Authentic Clubs
            </span>
            <span className="font-mono text-mono-sm text-metallic-silver">{userClub.shortCode}</span>
          </div>

          <h2 className="font-headline text-headline-lg text-dark-on-surface uppercase tracking-tight">
            Choose Your Club
          </h2>

          <div className="grid grid-cols-2 gap-2 max-h-[270px] overflow-y-auto pr-1">
            {CLUB_ORDER.map((clubId) => {
              const club = CLUBS[clubId];
              const isSelected = selection.userClub === clubId;
              return (
                <button
                  key={clubId}
                  type="button"
                  onClick={() => handleSelectClub(clubId)}
                  className={`text-left rounded-md p-2.5 transition-all duration-120 ease-out flex flex-col gap-1.5 cursor-pointer ${
                    isSelected
                      ? 'bg-dark-surface-container-high border-2 border-electric-blue'
                      : 'bg-dark-surface-container-low border border-dark-outline-variant hover:border-electric-blue'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <div
                      className="w-8 h-8 rounded-sm border border-white/30 flex items-center justify-center font-display text-[11px] font-extrabold shrink-0"
                      style={{
                        backgroundColor: club.colors.homePrimary,
                        color: club.colors.homeText,
                      }}
                    >
                      {club.shortCode}
                    </div>
                    <div className="flex items-center gap-0.5">
                      <span className="w-2.5 h-2.5 rounded-xs border border-white/25" style={{ backgroundColor: club.colors.homePrimary }} />
                      <span className="w-2.5 h-2.5 rounded-xs border border-white/25" style={{ backgroundColor: club.colors.homeShorts }} />
                      <span className="w-2.5 h-2.5 rounded-xs border border-white/25" style={{ backgroundColor: club.colors.homeSocks }} />
                    </div>
                  </div>
                  <div>
                    <h3 className="font-title text-xs text-dark-on-surface uppercase truncate">{club.name}</h3>
                    <p className="font-body text-[10px] text-dark-on-surface-variant truncate">{club.manager}</p>
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono text-metallic-silver pt-1 border-t border-dark-outline-variant/50">
                    <span>ATT {club.ratings.att}</span>
                    <span>MID {club.ratings.mid}</span>
                    <span>DEF {club.ratings.def}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Opponent Club Selector */}
          <div className="pt-2 border-t border-dark-outline-variant/60 flex flex-col gap-1.5">
            <span className="font-label text-[11px] text-metallic-silver uppercase tracking-wider">
              Opponent Club: <strong className="text-white">{CLUBS[selection.opponentClub && selection.opponentClub !== selection.userClub ? selection.opponentClub : (selection.userClub === 'real_madrid' ? 'fc_barcelona' : 'real_madrid')].name}</strong>
            </span>
            <div className="flex flex-wrap gap-1.5">
              {CLUB_ORDER.filter((cid) => cid !== selection.userClub).map((cid) => {
                const opp = CLUBS[cid];
                const activeOpp = (selection.opponentClub ?? (selection.userClub === 'real_madrid' ? 'fc_barcelona' : 'real_madrid')) === cid;
                return (
                  <button
                    key={cid}
                    type="button"
                    onClick={() => handleSelectOpponent(cid)}
                    className={`px-2 py-1 rounded border font-mono text-[10px] uppercase cursor-pointer transition-colors flex items-center gap-1 ${
                      activeOpp
                        ? 'bg-amber-400/20 border-amber-400 text-amber-200 font-bold'
                        : 'bg-dark-surface-container-low border-dark-outline-variant text-metallic-silver hover:border-electric-blue'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full border border-white/40" style={{ backgroundColor: opp.colors.homePrimary }} />
                    <span>{opp.shortCode}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Kit & Formation Controls */}
        <div className="rounded-lg bg-dark-surface-container/95 border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md flex-1 justify-between">
          <div className="flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-sm text-metallic-silver uppercase tracking-widest">
                Kit &amp; Tactical Setup
              </span>
              <span className="font-mono text-mono-sm text-electric-blue uppercase">{userClub.eraLabel}</span>
            </div>

            <div className="flex items-center gap-gutter-sm">
              {(['home', 'away'] as KitVariant[]).map((kit) => {
                const active = selection.homeKit === kit;
                const bg = kit === 'home' ? userClub.colors.homePrimary : userClub.colors.awayPrimary;
                const fg = kit === 'home' ? userClub.colors.homeText : userClub.colors.awayText;
                return (
                  <button
                    key={kit}
                    type="button"
                    onClick={() => handleKitToggle(kit)}
                    className={`flex-1 px-gutter-md py-gutter-sm rounded border flex items-center justify-center gap-gutter-sm font-label text-label-sm uppercase cursor-pointer transition-colors ${
                      active
                        ? 'border-electric-blue bg-dark-surface-container-high text-dark-on-surface'
                        : 'border-dark-outline-variant bg-dark-surface-container-low text-dark-on-surface-variant hover:border-electric-blue'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-sm border border-white/30 inline-block"
                      style={{ backgroundColor: bg, color: fg }}
                    />
                    <span>{kit === 'home' ? 'Home Kit' : 'Away Kit'}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-3 gap-gutter-sm">
              {FORMATIONS.map((fmt) => {
                const active = selection.formation === fmt.id;
                return (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      onUpdateSelection({ formation: fmt.id });
                    }}
                    className={`px-gutter-sm py-gutter-sm rounded border font-mono text-mono-sm uppercase cursor-pointer transition-colors ${
                      active
                        ? 'bg-electric-blue border-electric-blue text-dark-on-primary-container'
                        : 'bg-dark-surface-container-low border-dark-outline-variant text-dark-on-surface hover:border-electric-blue'
                    }`}
                  >
                    {fmt.id}
                  </button>
                );
              })}
            </div>
            <p className="font-body text-body-md text-dark-on-surface-variant">{activeFormation.style}</p>
          </div>

          <div className="flex items-center gap-gutter-sm pt-2">
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onBack();
              }}
              className="px-gutter-lg py-gutter-md rounded bg-dark-surface-container-high border border-dark-outline-variant text-dark-on-surface font-label text-label-lg uppercase hover:border-electric-blue transition-colors cursor-pointer"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => {
                soundFx.playConfirm();
                onStartMatch();
              }}
              className="flex-1 inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-md rounded bg-electric-blue text-dark-on-primary-container font-headline text-title-md uppercase hover:brightness-110 transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined" aria-hidden="true">sports_soccer</span>
              <span>Kick Off with {userClub.shortCode}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Right: Live Tactical Pitch, Starting Lineup & Substitutions */}
      <section className="col-span-12 lg:col-span-7 rounded-lg bg-dark-surface-container/95 border border-dark-outline-variant p-gutter-lg flex flex-col justify-between gap-gutter-md">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <span className="font-label text-label-sm text-electric-blue uppercase tracking-widest">
              Tactical Shape • {activeFormation.label}
            </span>
            <h3 className="font-headline text-headline-md text-dark-on-surface uppercase">
              Starting Lineup &amp; Substitutes
            </h3>
          </div>
          <span className="font-label text-xs text-metallic-silver uppercase">
            {swapCandidateId ? 'Select player to complete substitution' : 'Tap any outfield player + sub to swap'}
          </span>
        </div>

        {/* Tactical Pitch Visual */}
        <div className="relative w-full h-48 sm:h-56 rounded-md overflow-hidden border border-dark-outline-variant bg-[#115836]">
          <svg viewBox="0 0 100 60" className="w-full h-full" preserveAspectRatio="none" aria-hidden="true">
            <rect x="0" y="0" width="100" height="60" fill="#125C38" />
            {[0, 20, 40, 60, 80].map((x) => (
              <rect key={x} x={x} y="0" width="10" height="60" fill="#166B41" opacity="0.55" />
            ))}
            <rect x="3" y="3" width="94" height="54" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="0.6" />
            <line x1="50" y1="3" x2="50" y2="57" stroke="rgba(255,255,255,0.4)" strokeWidth="0.6" />
            <circle cx="50" cy="30" r="8" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="0.6" />
            <rect x="3" y="15" width="14" height="30" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="0.6" />
            <rect x="83" y="15" width="14" height="30" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="0.6" />
          </svg>

          {activeFormation.nodes.map((node, idx) => {
            const player = pitchMappedPlayers[idx] ?? pitchMappedPlayers[0];
            const isGk = node.label === 'GK';
            const kitBg = isGk
              ? userClub.colors.gkPrimary
              : selection.homeKit === 'home'
              ? userClub.colors.homePrimary
              : userClub.colors.awayPrimary;
            const kitText = isGk
              ? '#080E1D'
              : selection.homeKit === 'home'
              ? userClub.colors.homeText
              : userClub.colors.awayText;
            return (
              <div
                key={`${node.label}-${idx}`}
                style={{ left: `${node.x}%`, top: `${node.y}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1"
              >
                <div
                  className="w-8 h-8 rounded-full border-2 border-white shadow flex items-center justify-center font-mono text-xs font-bold tabular-nums"
                  style={{ backgroundColor: kitBg, color: kitText }}
                >
                  {player.number}
                </div>
                <span className="px-1.5 py-0.5 rounded-sm bg-dark-surface-container-lowest/90 text-[10px] font-label text-dark-on-surface whitespace-nowrap">
                  {player.shortName}
                </span>
              </div>
            );
          })}
        </div>

        {/* Starting 7 Squad List */}
        <div className="flex flex-col gap-2">
          <div className="font-label text-xs text-electric-blue uppercase tracking-wider">Starting Lineup (7)</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            {starters.map((player) => {
              const selectedForSwap = swapCandidateId === player.id;
              return (
                <button
                  key={player.id}
                  type="button"
                  disabled={player.role === 'GK'}
                  onClick={() => handlePlayerSwapClick(player)}
                  className={`rounded-sm border px-gutter-md py-2 flex items-center justify-between gap-2 text-left transition-colors ${
                    selectedForSwap
                      ? 'bg-electric-blue/15 border-electric-blue'
                      : player.role === 'GK'
                      ? 'bg-dark-surface-container-low/70 border-dark-outline-variant/60 cursor-default'
                      : 'bg-dark-surface-container-low border-dark-outline-variant/80 hover:border-electric-blue cursor-pointer'
                  }`}
                >
                  <div className="flex items-center gap-gutter-sm min-w-0">
                    <span className="font-mono text-mono-sm text-electric-blue tabular-nums w-6">#{player.number}</span>
                    <div className="min-w-0">
                      <div className="font-title text-sm text-dark-on-surface truncate">{player.name}</div>
                      <div className="font-label text-[11px] text-dark-on-surface-variant uppercase">
                        {player.role} · {player.position}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono text-title-md text-dark-on-surface tabular-nums shrink-0">{player.ovr}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Bench Substitutes */}
        <div className="flex flex-col gap-2 pt-1 border-t border-dark-outline-variant/60">
          <div className="font-label text-xs text-metallic-silver uppercase tracking-wider">
            Substitutes Bench ({bench.length})
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
            {bench.map((sub) => {
              const selectedForSwap = swapCandidateId === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => handlePlayerSwapClick(sub)}
                  className={`rounded-sm border px-3 py-2 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                    selectedForSwap
                      ? 'bg-electric-blue/15 border-electric-blue'
                      : 'bg-dark-surface-container-lowest border-dark-outline-variant hover:border-electric-blue'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-title text-xs text-dark-on-surface truncate">
                      #{sub.number} {sub.shortName}
                    </div>
                    <div className="font-label text-[10px] text-metallic-silver uppercase">
                      {sub.role} · {sub.position}
                    </div>
                  </div>
                  <span className="font-mono text-sm text-electric-blue tabular-nums shrink-0">{sub.ovr}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </main>
  );
};
