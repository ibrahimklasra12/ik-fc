import React, { useState } from 'react';
import { CLUBS, STADIUMS } from '../data/gameData';
import { CareerFixture, CareerSeasonState, ClubId } from '../types/game';
import { soundFx } from '../utils/soundFx';

interface CareerModeProps {
  career: CareerSeasonState | null;
  onStartCareer: (clubId: ClubId) => void;
  onStartNextSeason: () => void;
  onResetCareer: () => void;
  onPlayFixture: (fixture: CareerFixture) => void;
  onBack: () => void;
}

type CareerTab = 'SCHEDULE' | 'TABLE' | 'LEADERS' | 'TROPHIES';

export const CareerMode: React.FC<CareerModeProps> = ({
  career,
  onStartCareer,
  onStartNextSeason,
  onResetCareer,
  onPlayFixture,
  onBack,
}) => {
  const [selectedClub, setSelectedClub] = useState<ClubId>('real_madrid');
  const [activeTab, setActiveTab] = useState<CareerTab>('SCHEDULE');
  const [confirmReset, setConfirmReset] = useState(false);

  if (!career || !career.started) {
    return (
      <main className="relative z-10 flex-1 w-full px-4 sm:px-page-margin py-gutter-lg flex items-center justify-center">
        <section className="w-full max-w-4xl rounded-xl bg-dark-surface-container/95 border border-electric-blue/60 p-6 sm:p-8 flex flex-col gap-6 shadow-2xl">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="font-label text-label-sm text-electric-blue uppercase tracking-widest">
                IK FC 2026 • Manager Career
              </span>
              <h2 className="font-display text-3xl sm:text-headline-lg text-dark-on-surface uppercase italic tracking-tight">
                Start New Career Season
              </h2>
              <p className="font-body text-body-md text-dark-on-surface-variant mt-1">
                Lead your club as Manager <strong className="text-white">Ibrahim Klasra</strong> across an 8-club league campaign with live standings, Golden Boot race, and championship trophies.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onBack();
              }}
              className="px-4 py-2 rounded bg-dark-surface-container-high border border-dark-outline-variant text-metallic-silver font-label text-xs uppercase hover:border-electric-blue cursor-pointer"
            >
              Back
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(['real_madrid', 'fc_barcelona'] as const).map((cid) => {
              const club = CLUBS[cid];
              const isSelected = selectedClub === cid;
              const starLabel = cid === 'real_madrid' ? 'Cristiano Ronaldo (#7) • Bernabéu' : 'Lionel Messi (#10) • Camp Nou';
              return (
                <button
                  key={cid}
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setSelectedClub(cid);
                  }}
                  className={`rounded-lg p-5 border text-left transition-colors cursor-pointer flex flex-col gap-3 ${
                    isSelected
                      ? 'bg-dark-surface-container-high border-2 border-electric-blue shadow-[0_0_24px_rgba(0,163,255,0.18)]'
                      : 'bg-dark-surface-container-low border-dark-outline-variant hover:border-electric-blue/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-5 h-5 rounded-sm border border-white/40 shrink-0"
                        style={{ backgroundColor: club.colors.homePrimary }}
                      />
                      <span className="font-headline text-xl text-white uppercase">{club.name}</span>
                    </div>
                    <span className="font-mono text-xs px-2 py-0.5 rounded bg-dark-surface-container-lowest text-electric-blue border border-electric-blue/40">
                      {club.shortCode}
                    </span>
                  </div>
                  <p className="font-body text-xs text-metallic-silver">{starLabel}</p>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-dark-outline-variant/60">
                    <div className="text-center">
                      <div className="font-label text-[10px] text-dark-on-surface-variant uppercase">ATT</div>
                      <div className="font-mono text-base font-bold text-white tabular-nums">{club.ratings.att}</div>
                    </div>
                    <div className="text-center">
                      <div className="font-label text-[10px] text-dark-on-surface-variant uppercase">MID</div>
                      <div className="font-mono text-base font-bold text-white tabular-nums">{club.ratings.mid}</div>
                    </div>
                    <div className="text-center">
                      <div className="font-label text-[10px] text-dark-on-surface-variant uppercase">DEF</div>
                      <div className="font-mono text-base font-bold text-white tabular-nums">{club.ratings.def}</div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              soundFx.playConfirm();
              onStartCareer(selectedClub);
            }}
            className="w-full py-3.5 px-6 rounded-lg bg-electric-blue text-dark-on-primary-container font-headline text-base uppercase tracking-wider hover:brightness-110 active:scale-[0.99] transition-all cursor-pointer flex items-center justify-center gap-2 shadow-lg"
          >
            <span className="material-symbols-outlined text-xl" aria-hidden="true">
              emoji_events
            </span>
            <span>Begin Season 1 with {CLUBS[selectedClub].name}</span>
          </button>
        </section>
      </main>
    );
  }

  const userClubConfig = CLUBS[career.userClub];
  const userPos = career.standings.findIndex((s) => s.clubKey === career.userClub) + 1;
  const userStanding = career.standings.find((s) => s.clubKey === career.userClub);
  const nextUserFixture = career.fixtures.find((f) => f.isUserMatch && !f.played);
  const topScorers = [...career.playerStats].sort((a, b) => b.goals - a.goals || b.assists - a.assists).slice(0, 8);
  const topAssisters = [...career.playerStats].sort((a, b) => b.assists - a.assists || b.goals - a.goals).slice(0, 8);
  const champion = career.standings[0];
  const rounds = Array.from(new Set(career.fixtures.map((f) => f.round))).sort((a, b) => a - b);

  return (
    <main className="relative z-10 flex-1 w-full px-4 sm:px-page-margin py-gutter-lg flex flex-col gap-gutter-md">
      {/* Career Top Overview Strip */}
      <section className="rounded-xl bg-dark-surface-container/95 border border-electric-blue/50 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className="w-11 h-11 rounded-lg border border-white/40 flex items-center justify-center font-headline text-sm font-bold shadow"
            style={{
              backgroundColor: userClubConfig.colors.homePrimary,
              color: userClubConfig.colors.homeText,
            }}
          >
            {userClubConfig.shortCode}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-label text-[11px] text-electric-blue uppercase tracking-widest">
                Season {career.seasonNumber} • Manager: {career.managerName}
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl text-white uppercase italic tracking-tight">
              {userClubConfig.name} Career Hub
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-lg bg-dark-surface-container-low border border-dark-outline-variant px-3.5 py-2 flex items-center gap-4">
            <div className="text-center">
              <div className="font-label text-[10px] text-metallic-silver uppercase">Rank</div>
              <div className="font-mono text-base font-bold text-electric-blue tabular-nums">#{userPos || '-'}</div>
            </div>
            <div className="h-6 w-px bg-dark-outline-variant" />
            <div className="text-center">
              <div className="font-label text-[10px] text-metallic-silver uppercase">Points</div>
              <div className="font-mono text-base font-bold text-white tabular-nums">{userStanding?.points ?? 0}</div>
            </div>
            <div className="h-6 w-px bg-dark-outline-variant" />
            <div className="text-center">
              <div className="font-label text-[10px] text-metallic-silver uppercase">Trophies</div>
              <div className="font-mono text-base font-bold text-amber-400 tabular-nums">{career.trophies.length}</div>
            </div>
          </div>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                setConfirmReset(true);
              }}
              className="px-3 py-2.5 rounded bg-dark-surface-container-high border border-dark-outline-variant text-metallic-silver font-label text-xs uppercase hover:border-card-red hover:text-card-red cursor-pointer"
            >
              Reset Career
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  soundFx.playConfirm();
                  setConfirmReset(false);
                  onResetCareer();
                }}
                className="px-3 py-2.5 rounded bg-card-red text-white font-label text-xs uppercase cursor-pointer"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2.5 py-2.5 rounded bg-dark-surface-container-high border border-dark-outline-variant text-metallic-silver font-label text-xs uppercase cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Navigation Sub-tabs */}
      <nav className="flex flex-wrap items-center gap-2" aria-label="Career Sections">
        {([
          { id: 'SCHEDULE', label: 'Next Match & Schedule', icon: 'calendar_month' },
          { id: 'TABLE', label: 'League Table', icon: 'leaderboard' },
          { id: 'LEADERS', label: 'Scorers & Assists', icon: 'sports_soccer' },
          { id: 'TROPHIES', label: `Trophies (${career.trophies.length})`, icon: 'emoji_events' },
        ] as const).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                soundFx.playClick();
                setActiveTab(tab.id);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border font-label text-xs uppercase tracking-wider cursor-pointer transition-colors ${
                active
                  ? 'bg-electric-blue border-electric-blue text-dark-on-primary-container font-bold'
                  : 'bg-dark-surface-container/90 border-dark-outline-variant text-metallic-silver hover:border-electric-blue hover:text-white'
              }`}
            >
              <span className="material-symbols-outlined text-base" aria-hidden="true">
                {tab.icon}
              </span>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Tab Content */}
      {activeTab === 'SCHEDULE' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md">
          {/* Left: Next Match / Season Complete CTA */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            {nextUserFixture ? (
              <div className="rounded-xl bg-dark-surface-container/95 border-2 border-electric-blue p-5 flex flex-col gap-4 shadow-xl">
                <div className="flex items-center justify-between">
                  <span className="font-label text-xs text-electric-blue uppercase tracking-widest">
                    Next Matchday • Round {nextUserFixture.round} / 7
                  </span>
                  <span className="font-mono text-xs text-metallic-silver">
                    {STADIUMS.find((s) => s.id === nextUserFixture.stadiumId)?.name ?? 'Stadium'}
                  </span>
                </div>

                <div className="rounded-lg bg-dark-surface-container-low border border-dark-outline-variant p-4 flex items-center justify-between gap-3">
                  <div className="flex-1 text-center">
                    <div className="font-mono text-xs text-electric-blue">{nextUserFixture.homeShortCode}</div>
                    <div className="font-headline text-lg text-white uppercase leading-tight mt-0.5">
                      {nextUserFixture.homeName}
                    </div>
                    <div className="font-label text-[10px] text-metallic-silver uppercase mt-1">Home</div>
                  </div>
                  <div className="font-display text-2xl italic text-amber-400 px-2">VS</div>
                  <div className="flex-1 text-center">
                    <div className="font-mono text-xs text-electric-blue">{nextUserFixture.awayShortCode}</div>
                    <div className="font-headline text-lg text-white uppercase leading-tight mt-0.5">
                      {nextUserFixture.awayName}
                    </div>
                    <div className="font-label text-[10px] text-metallic-silver uppercase mt-1">Away</div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    soundFx.playConfirm();
                    onPlayFixture(nextUserFixture);
                  }}
                  className="w-full py-3.5 px-5 rounded-lg bg-electric-blue text-dark-on-primary-container font-headline text-base uppercase tracking-wider hover:brightness-110 active:scale-[0.99] transition-all cursor-pointer flex items-center justify-center gap-2 shadow-lg"
                >
                  <span className="material-symbols-outlined text-xl" aria-hidden="true">
                    sports_soccer
                  </span>
                  <span>Play Match (Round {nextUserFixture.round})</span>
                </button>
              </div>
            ) : (
              <div className="rounded-xl bg-dark-surface-container/95 border-2 border-pitch-green p-5 flex flex-col gap-4 shadow-xl">
                <span className="font-label text-xs text-pitch-green uppercase tracking-widest">
                  Season {career.seasonNumber} Complete
                </span>
                <h3 className="font-display text-2xl italic text-white uppercase">
                  {champion?.clubKey === career.userClub
                    ? `Champions! ${userClubConfig.name} Lift the Title`
                    : `League Winner: ${champion?.name ?? 'Unknown'}`}
                </h3>
                <p className="font-body text-sm text-dark-on-surface-variant">
                  You finished <strong className="text-white">#{userPos}</strong> with{' '}
                  <strong className="text-electric-blue tabular-nums">{userStanding?.points ?? 0} points</strong> (
                  {userStanding?.won ?? 0}W-{userStanding?.drawn ?? 0}D-{userStanding?.lost ?? 0}L). All trophies stay in your club cabinet!
                </p>
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playConfirm();
                    onStartNextSeason();
                  }}
                  className="w-full py-3.5 px-5 rounded-lg bg-pitch-green text-dark-on-primary-container font-headline text-base uppercase tracking-wider hover:brightness-110 cursor-pointer flex items-center justify-center gap-2"
                >
                  <span className="material-symbols-outlined text-xl" aria-hidden="true">
                    play_arrow
                  </span>
                  <span>Start Season {career.seasonNumber + 1}</span>
                </button>
              </div>
            )}
          </div>

          {/* Right: Full Season Schedule */}
          <div className="lg:col-span-7 rounded-xl bg-dark-surface-container/95 border border-dark-outline-variant p-4 sm:p-5 flex flex-col gap-3 max-h-[540px] overflow-y-auto">
            <h3 className="font-headline text-lg text-white uppercase">Season {career.seasonNumber} Fixtures</h3>
            <div className="flex flex-col gap-3">
              {rounds.map((roundNum) => {
                const roundMatches = career.fixtures.filter((f) => f.round === roundNum);
                return (
                  <div key={roundNum} className="rounded-lg bg-dark-surface-container-low border border-dark-outline-variant/80 p-3 flex flex-col gap-2">
                    <div className="font-label text-[11px] text-electric-blue uppercase tracking-wider">
                      Round {roundNum}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {roundMatches.map((fix) => (
                        <div
                          key={fix.id}
                          className={`rounded px-3 py-2 border flex items-center justify-between gap-2 text-xs ${
                            fix.isUserMatch
                              ? 'bg-electric-blue/10 border-electric-blue/60 text-white'
                              : 'bg-dark-surface-container border-dark-outline-variant/50 text-metallic-silver'
                          }`}
                        >
                          <span className="font-label uppercase truncate">{fix.homeShortCode}</span>
                          {fix.played ? (
                            <span className="font-mono font-bold text-white tabular-nums px-2 py-0.5 rounded bg-dark-surface-container-lowest">
                              {fix.homeGoals} - {fix.awayGoals}
                            </span>
                          ) : (
                            <span className="font-label text-[10px] text-dark-on-surface-variant uppercase">vs</span>
                          )}
                          <span className="font-label uppercase truncate text-right">{fix.awayShortCode}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {activeTab === 'TABLE' && (
        <section className="rounded-xl bg-dark-surface-container/95 border border-dark-outline-variant p-4 sm:p-5 overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[540px]">
            <thead>
              <tr className="border-b border-dark-outline-variant text-[11px] font-label text-metallic-silver uppercase">
                <th className="py-2.5 px-3">Pos</th>
                <th className="py-2.5 px-3">Club</th>
                <th className="py-2.5 px-2 text-center">P</th>
                <th className="py-2.5 px-2 text-center">W</th>
                <th className="py-2.5 px-2 text-center">D</th>
                <th className="py-2.5 px-2 text-center">L</th>
                <th className="py-2.5 px-2 text-center">GF</th>
                <th className="py-2.5 px-2 text-center">GA</th>
                <th className="py-2.5 px-2 text-center">GD</th>
                <th className="py-2.5 px-3 text-right">Pts</th>
              </tr>
            </thead>
            <tbody>
              {career.standings.map((team, idx) => {
                const isUser = team.clubKey === career.userClub;
                const gd = team.gf - team.ga;
                return (
                  <tr
                    key={team.clubKey}
                    className={`border-b border-dark-outline-variant/40 text-sm ${
                      isUser ? 'bg-electric-blue/15 text-white font-semibold' : 'text-dark-on-surface'
                    }`}
                  >
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      <span className={idx === 0 ? 'text-amber-400 font-bold' : 'text-metallic-silver'}>
                        {idx + 1}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-3 h-3 rounded-sm border border-white/30 shrink-0"
                          style={{ backgroundColor: team.color }}
                        />
                        <span className="font-title uppercase">{team.name}</span>
                        {isUser && (
                          <span className="text-[10px] font-label uppercase px-1.5 py-0.5 rounded bg-electric-blue text-dark-on-primary-container">
                            You
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono tabular-nums">{team.played}</td>
                    <td className="py-2.5 px-2 text-center font-mono tabular-nums">{team.won}</td>
                    <td className="py-2.5 px-2 text-center font-mono tabular-nums">{team.drawn}</td>
                    <td className="py-2.5 px-2 text-center font-mono tabular-nums">{team.lost}</td>
                    <td className="py-2.5 px-2 text-center font-mono tabular-nums">{team.gf}</td>
                    <td className="py-2.5 px-2 text-center font-mono tabular-nums">{team.ga}</td>
                    <td className="py-2.5 px-2 text-center font-mono tabular-nums">
                      {gd > 0 ? `+${gd}` : gd}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-electric-blue tabular-nums">
                      {team.points}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}

      {activeTab === 'LEADERS' && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
          <div className="rounded-xl bg-dark-surface-container/95 border border-dark-outline-variant p-4 sm:p-5 flex flex-col gap-3">
            <h3 className="font-headline text-lg text-white uppercase flex items-center gap-2">
              <span className="material-symbols-outlined text-electric-blue" aria-hidden="true">
                sports_soccer
              </span>
              Top Goalscorers
            </h3>
            <div className="flex flex-col gap-2">
              {topScorers.map((p, idx) => (
                <div
                  key={p.playerId}
                  className="rounded-lg bg-dark-surface-container-low border border-dark-outline-variant/60 px-3 py-2 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono text-xs text-metallic-silver w-5 tabular-nums">{idx + 1}.</span>
                    <span className="font-mono text-xs px-1.5 py-0.5 rounded bg-dark-surface-container text-electric-blue tabular-nums">
                      #{p.number}
                    </span>
                    <div className="truncate">
                      <div className="font-title text-sm text-white uppercase truncate">{p.shortName}</div>
                      <div className="font-label text-[10px] text-metallic-silver uppercase">{p.clubName}</div>
                    </div>
                  </div>
                  <div className="font-mono text-base font-bold text-electric-blue tabular-nums shrink-0">
                    {p.goals} G
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-dark-surface-container/95 border border-dark-outline-variant p-4 sm:p-5 flex flex-col gap-3">
            <h3 className="font-headline text-lg text-white uppercase flex items-center gap-2">
              <span className="material-symbols-outlined text-pitch-green" aria-hidden="true">
                assistant
              </span>
              Top Assists
            </h3>
            <div className="flex flex-col gap-2">
              {topAssisters.map((p, idx) => (
                <div
                  key={p.playerId}
                  className="rounded-lg bg-dark-surface-container-low border border-dark-outline-variant/60 px-3 py-2 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono text-xs text-metallic-silver w-5 tabular-nums">{idx + 1}.</span>
                    <span className="font-mono text-xs px-1.5 py-0.5 rounded bg-dark-surface-container text-pitch-green tabular-nums">
                      #{p.number}
                    </span>
                    <div className="truncate">
                      <div className="font-title text-sm text-white uppercase truncate">{p.shortName}</div>
                      <div className="font-label text-[10px] text-metallic-silver uppercase">{p.clubName}</div>
                    </div>
                  </div>
                  <div className="font-mono text-base font-bold text-pitch-green tabular-nums shrink-0">
                    {p.assists} A
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {activeTab === 'TROPHIES' && (
        <section className="rounded-xl bg-dark-surface-container/95 border border-dark-outline-variant p-5 flex flex-col gap-4">
          <h3 className="font-headline text-lg text-white uppercase">Club Trophy Cabinet</h3>
          {career.trophies.length === 0 ? (
            <div className="rounded-lg bg-dark-surface-container-low border border-dark-outline-variant p-6 text-center text-sm text-metallic-silver">
              No silverware yet. Finish #1 in the League Table or claim the Golden Boot at the end of Season {career.seasonNumber} to earn your first trophy!
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {career.trophies.map((trophy) => (
                <div
                  key={trophy.id}
                  className="rounded-lg bg-dark-surface-container-high border border-amber-400/60 p-4 flex items-center gap-3"
                >
                  <span className="material-symbols-outlined text-3xl text-amber-400" aria-hidden="true">
                    emoji_events
                  </span>
                  <div>
                    <div className="font-title text-sm text-white uppercase">{trophy.title}</div>
                    <div className="font-label text-[11px] text-metallic-silver uppercase">
                      Season {trophy.season} • {trophy.clubName}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </main>
  );
};
