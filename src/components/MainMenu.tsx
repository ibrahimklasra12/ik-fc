import React, { useState } from 'react';
import { CLUBS, PLAYERS, STADIUMS, STITCH_IMAGES } from '../data/gameData';
import { OfflinePackState } from '../hooks/usePWAInstall';
import { GameSettings, MatchSelection, ScreenId, SuperstarId } from '../types/game';
import { soundFx } from '../utils/soundFx';

interface MainMenuProps {
  selection: MatchSelection;
  settings: GameSettings;
  isOnline: boolean;
  canPromptInstall: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  offlineState: OfflinePackState;
  downloadProgress: number;
  onPromptInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
  onDownloadOfflineGame: () => Promise<void>;
  onSelectSuperstar: (star: SuperstarId) => void;
  onSelectClub: (club: 'real_madrid' | 'fc_barcelona') => void;
  onNavigate: (screen: ScreenId) => void;
  onStartMatch: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  selection,
  settings,
  isOnline,
  canPromptInstall,
  isInstalled,
  isIOS,
  offlineState,
  downloadProgress,
  onPromptInstall,
  onDownloadOfflineGame,
  onSelectSuperstar,
  onSelectClub,
  onNavigate,
  onStartMatch,
}) => {
  const [ronaldoImgErr, setRonaldoImgErr] = useState(false);
  const [messiImgErr, setMessiImgErr] = useState(false);
  const [installHelpOpen, setInstallHelpOpen] = useState(false);

  const ronaldo = PLAYERS.find((p) => p.id === 'ronaldo')!;
  const messi = PLAYERS.find((p) => p.id === 'messi')!;
  const selectedClub = CLUBS[selection.userClub];
  const selectedStadium = STADIUMS.find((s) => s.id === selection.stadiumId) ?? STADIUMS[0];
  const activeCaptain = PLAYERS.find((p) => p.id === selection.captainId) ?? ronaldo;

  const handleCardKeyDown = (e: React.KeyboardEvent, action: () => void) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      action();
    }
  };

  const handleInstallClick = async () => {
    soundFx.playConfirm();
    if (canPromptInstall) {
      await onPromptInstall();
    } else {
      setInstallHelpOpen((prev) => !prev);
    }
  };

  return (
    <main className="relative z-10 flex-1 w-full px-4 sm:px-page-margin py-gutter-lg grid grid-cols-12 gap-gutter-lg lg:gap-gutter-xl items-stretch">
      {/* LEFT COMMAND RAIL (Cols 1-5) */}
      <section className="col-span-12 lg:col-span-5 flex flex-col justify-between gap-gutter-md" aria-label="Main Menu Navigation">
        {/* Hero Play Match & Team Quick Select Card */}
        <div className="rounded-lg bg-dark-surface-container/95 border border-electric-blue/70 p-gutter-lg flex flex-col gap-gutter-md shadow-xl">
          <div className="flex items-center justify-between gap-gutter-sm flex-wrap">
            <span className="font-label text-label-sm text-electric-blue uppercase tracking-widest">
              Featured Matchday • Ultimate 2026
            </span>
            <span className="font-mono text-mono-sm text-metallic-silver tabular-nums">
              EL CLÁSICO • 11–12
            </span>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-headline-lg text-dark-on-surface uppercase tracking-tight">
              Kick Off Match
            </h2>
            <p className="font-body text-body-md text-dark-on-surface-variant text-pretty">
              Command {selectedClub.name} at {selectedStadium.name} with realistic 3D broadcast cameras, strict manual switching, set pieces, and slow-mo replays.
            </p>
          </div>

          {/* Quick Club Toggle: Real Madrid vs FC Barcelona */}
          <div className="grid grid-cols-2 gap-gutter-sm">
            {(['real_madrid', 'fc_barcelona'] as const).map((clubId) => {
              const club = CLUBS[clubId];
              const active = selection.userClub === clubId;
              return (
                <button
                  key={clubId}
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    onSelectClub(clubId);
                  }}
                  className={`px-3 py-2.5 rounded border flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    active
                      ? 'bg-dark-surface-container-high border-electric-blue text-dark-on-surface'
                      : 'bg-dark-surface-container-low border-dark-outline-variant text-dark-on-surface-variant hover:border-electric-blue'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-3.5 h-3.5 rounded-sm border border-white/40 shrink-0"
                      style={{ backgroundColor: club.colors.homePrimary }}
                    />
                    <span className="font-label text-xs uppercase truncate">{club.name}</span>
                  </div>
                  <span className="font-mono text-xs text-electric-blue">{club.shortCode}</span>
                </button>
              );
            })}
          </div>

          {/* Primary PLAY MATCH CTA */}
          <button
            type="button"
            onClick={() => {
              soundFx.playConfirm();
              onStartMatch();
            }}
            className="w-full inline-flex items-center justify-between px-gutter-lg py-gutter-md rounded bg-electric-blue text-dark-on-primary-container font-label uppercase tracking-wider transition-all duration-120 ease-out hover:brightness-110 active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-white shadow-lg"
          >
            <span className="flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                sports_soccer
              </span>
              <span className="font-headline text-title-lg uppercase">Play Match</span>
            </span>
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              arrow_forward
            </span>
          </button>

          {/* DOWNLOAD GAME (Offline Pack) & INSTALL APP (PWA) Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <button
              type="button"
              onClick={() => {
                soundFx.playConfirm();
                onDownloadOfflineGame();
              }}
              className={`px-3 py-2.5 rounded border flex items-center justify-center gap-2 font-label text-xs uppercase transition-colors cursor-pointer ${
                offlineState === 'ready'
                  ? 'bg-pitch-green/15 border-pitch-green/70 text-pitch-green'
                  : 'bg-dark-surface-container-low border-dark-outline-variant text-dark-on-surface hover:border-electric-blue'
              }`}
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                {offlineState === 'ready' ? 'download_done' : 'download'}
              </span>
              <span>
                {offlineState === 'downloading'
                  ? `Downloading ${downloadProgress}%`
                  : offlineState === 'ready'
                  ? 'Offline Ready'
                  : 'Download Game'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleInstallClick}
              disabled={isInstalled}
              className={`px-3 py-2.5 rounded border flex items-center justify-center gap-2 font-label text-xs uppercase transition-colors ${
                isInstalled
                  ? 'bg-pitch-green/15 border-pitch-green/60 text-pitch-green cursor-default'
                  : 'bg-dark-surface-container-low border-electric-blue/60 text-electric-blue hover:bg-electric-blue/10 cursor-pointer'
              }`}
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                {isInstalled ? 'verified' : 'install_mobile'}
              </span>
              <span>{isInstalled ? 'App Installed' : 'Install App'}</span>
            </button>
          </div>

          {/* Install Instructions Helper (when native prompt is unavailable / iOS Safari) */}
          {installHelpOpen && !isInstalled && (
            <div className="rounded bg-dark-surface-container-lowest border border-electric-blue/60 p-3 text-xs font-body text-dark-on-surface-variant flex items-start justify-between gap-2">
              <p>
                {isIOS
                  ? 'On iPhone / iPad Safari: tap Share, then select "Add to Home Screen" to install IK FC 2026 in full screen.'
                  : 'Open browser menu (Install IK FC 2026 / Add to Home Screen) to install this app for full-screen landscape play.'}
              </p>
              <button
                type="button"
                onClick={() => setInstallHelpOpen(false)}
                className="text-metallic-silver hover:text-dark-on-surface shrink-0 cursor-pointer"
                aria-label="Dismiss install guide"
              >
                <span className="material-symbols-outlined text-base">close</span>
              </button>
            </div>
          )}
        </div>

        {/* Navigation Cards: Team, Player, Stadium, Graphics/Sound/Controls Settings */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md flex-1">
          {/* Team Selection & Substitutions */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => {
              soundFx.playClick();
              onNavigate('TEAM_SELECTION');
            }}
            onKeyDown={(e) =>
              handleCardKeyDown(e, () => {
                soundFx.playClick();
                onNavigate('TEAM_SELECTION');
              })
            }
            className="h-full rounded-md bg-dark-surface-container-low/95 border border-dark-outline-variant p-gutter-md flex flex-col justify-between gap-gutter-sm transition-colors duration-120 ease-out hover:border-electric-blue hover:bg-dark-surface-container-high cursor-pointer focus-visible:outline-2 focus-visible:outline-electric-blue"
          >
            <header className="flex items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-sm text-electric-blue uppercase">
                Lineup &amp; Subs • {selectedClub.shortCode}
              </span>
              <span className="material-symbols-outlined text-title-lg text-electric-blue" aria-hidden="true">
                shield
              </span>
            </header>
            <div>
              <h3 className="font-title text-title-md text-dark-on-surface uppercase">Team Selection</h3>
              <p className="font-body text-body-md text-dark-on-surface-variant">
                {selectedClub.name} ({selection.formation})
              </p>
            </div>
          </div>

          {/* Player Selection */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => {
              soundFx.playClick();
              onNavigate('PLAYER_SELECTION');
            }}
            onKeyDown={(e) =>
              handleCardKeyDown(e, () => {
                soundFx.playClick();
                onNavigate('PLAYER_SELECTION');
              })
            }
            className="h-full rounded-md bg-dark-surface-container-low/95 border border-dark-outline-variant p-gutter-md flex flex-col justify-between gap-gutter-sm transition-colors duration-120 ease-out hover:border-electric-blue hover:bg-dark-surface-container-high cursor-pointer focus-visible:outline-2 focus-visible:outline-electric-blue"
          >
            <header className="flex items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-sm text-metallic-silver uppercase">
                Superstars • #{activeCaptain.number}
              </span>
              <span className="material-symbols-outlined text-title-lg text-metallic-silver" aria-hidden="true">
                person_celebrate
              </span>
            </header>
            <div>
              <h3 className="font-title text-title-md text-dark-on-surface uppercase">Player Selection</h3>
              <p className="font-body text-body-md text-dark-on-surface-variant">
                Captain: {activeCaptain.shortName} ({activeCaptain.ovr})
              </p>
            </div>
          </div>

          {/* Stadium Selection */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => {
              soundFx.playClick();
              onNavigate('STADIUM_SELECTION');
            }}
            onKeyDown={(e) =>
              handleCardKeyDown(e, () => {
                soundFx.playClick();
                onNavigate('STADIUM_SELECTION');
              })
            }
            className="h-full rounded-md bg-dark-surface-container-low/95 border border-dark-outline-variant p-gutter-md flex flex-col justify-between gap-gutter-sm transition-colors duration-120 ease-out hover:border-electric-blue hover:bg-dark-surface-container-high cursor-pointer focus-visible:outline-2 focus-visible:outline-electric-blue"
          >
            <header className="flex items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-sm text-metallic-silver uppercase">Atmosphere</span>
              <span className="material-symbols-outlined text-title-lg text-metallic-silver" aria-hidden="true">
                stadium
              </span>
            </header>
            <div>
              <h3 className="font-title text-title-md text-dark-on-surface uppercase">Stadium Selection</h3>
              <p className="font-body text-body-md text-dark-on-surface-variant">{selectedStadium.name}</p>
            </div>
          </div>

          {/* Settings: Graphics, Sound, Game Controls */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => {
              soundFx.playClick();
              onNavigate('SETTINGS');
            }}
            onKeyDown={(e) =>
              handleCardKeyDown(e, () => {
                soundFx.playClick();
                onNavigate('SETTINGS');
              })
            }
            className="h-full rounded-md bg-dark-surface-container-low/95 border border-dark-outline-variant p-gutter-md flex flex-col justify-between gap-gutter-sm transition-colors duration-120 ease-out hover:border-electric-blue hover:bg-dark-surface-container-high cursor-pointer focus-visible:outline-2 focus-visible:outline-electric-blue"
          >
            <header className="flex items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-sm text-metallic-silver uppercase">
                Graphics · Sound · Controls
              </span>
              <span className="material-symbols-outlined text-title-lg text-metallic-silver" aria-hidden="true">
                tune
              </span>
            </header>
            <div>
              <h3 className="font-title text-title-md text-dark-on-surface uppercase">Settings</h3>
              <p className="font-body text-body-md text-dark-on-surface-variant">
                {settings.graphicsQuality.toUpperCase()} GFX · {settings.soundEnabled ? `${Math.round(settings.masterVolume * 100)}% Vol` : 'Muted'} · {!isOnline ? 'Offline' : offlineState === 'ready' ? 'Cached' : 'Web'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* RIGHT SUPERSTAR DUEL STAGE (Cols 6-12) */}
      <section className="col-span-12 lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-gutter-lg items-stretch" aria-label="Featured Superstars">
        {/* CRISTIANO RONALDO — REAL MADRID 2011-12 */}
        <article
          id="card-ronaldo"
          role="button"
          tabIndex={0}
          aria-pressed={selection.featuredSuperstar === 'ronaldo'}
          onClick={() => {
            soundFx.playConfirm();
            onSelectSuperstar('ronaldo');
          }}
          onKeyDown={(e) =>
            handleCardKeyDown(e, () => {
              soundFx.playConfirm();
              onSelectSuperstar('ronaldo');
            })
          }
          className={`relative h-full min-h-[420px] rounded-lg overflow-hidden bg-dark-surface-container cursor-pointer flex flex-col justify-between transition-transform duration-120 ease-out hover:scale-[1.01] focus-visible:outline-2 focus-visible:outline-electric-blue ${
            selection.featuredSuperstar === 'ronaldo'
              ? 'border-2 border-electric-blue shadow-[0_0_32px_rgba(0,163,255,0.22)]'
              : 'border border-dark-outline-variant hover:border-electric-blue'
          }`}
        >
          {!ronaldoImgErr ? (
            <img
              src={STITCH_IMAGES.ronaldoHero}
              alt="Cristiano Ronaldo in 2011-12 Real Madrid white kit"
              onError={() => setRonaldoImgErr(true)}
              className="absolute inset-0 w-full h-full object-cover object-top"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-dark-surface-container-highest via-dark-surface-container to-dark-surface-container-lowest flex items-center justify-center">
              <span className="font-display text-7xl italic text-electric-blue/20">CR7</span>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-dark-surface-container-lowest via-dark-surface-container-lowest/70 to-dark-surface-container-lowest/55" />

          {/* Card Top Telemetry */}
          <header className="relative z-10 p-gutter-md flex items-start justify-between gap-gutter-sm">
            <div className="flex flex-col gap-gutter-xs">
              <span
                className={`inline-flex items-center justify-center px-gutter-md py-gutter-xs rounded-sm font-mono tabular-nums w-fit ${
                  selection.featuredSuperstar === 'ronaldo'
                    ? 'bg-electric-blue text-dark-on-primary-container'
                    : 'bg-dark-surface-container-highest border border-metallic-silver text-dark-on-surface'
                }`}
              >
                <span className="text-mono-stat">{ronaldo.ovr}</span>
              </span>
              <span className="font-label text-label-sm text-metallic-silver uppercase tracking-wider">
                {ronaldo.position} • {ronaldo.nationality}
              </span>
            </div>

            <div className="px-gutter-sm py-gutter-xs rounded-sm bg-dark-surface-container-lowest/90 border border-dark-outline-variant">
              <span className="font-label text-label-sm text-dark-on-surface uppercase">Real Madrid</span>
            </div>
          </header>

          {/* Card Bottom Identity & Stats */}
          <div className="relative z-10 p-gutter-md flex flex-col gap-gutter-sm">
            <div>
              <p className="font-label text-label-sm text-dark-primary uppercase tracking-widest">
                Signature: {ronaldo.signatureCelebration}
              </p>
              <h3 className="font-display text-headline-lg text-dark-on-surface uppercase italic tracking-tight">
                {ronaldo.name}
              </h3>
            </div>

            <div className="grid grid-cols-3 gap-gutter-sm pt-gutter-sm border-t border-dark-outline-variant/80">
              <div className="bg-dark-surface-container-lowest/85 rounded-sm p-gutter-sm flex flex-col items-center">
                <span className="font-label text-label-sm text-dark-on-surface-variant uppercase">PAC</span>
                <span className="font-mono text-mono-stat text-dark-on-surface tabular-nums">{ronaldo.stats.pac}</span>
              </div>
              <div className="bg-dark-surface-container-lowest/85 rounded-sm p-gutter-sm flex flex-col items-center">
                <span className="font-label text-label-sm text-dark-on-surface-variant uppercase">SHO</span>
                <span className="font-mono text-mono-stat text-electric-blue tabular-nums">{ronaldo.stats.sho}</span>
              </div>
              <div className="bg-dark-surface-container-lowest/85 rounded-sm p-gutter-sm flex flex-col items-center">
                <span className="font-label text-label-sm text-dark-on-surface-variant uppercase">DRI</span>
                <span className="font-mono text-mono-stat text-dark-on-surface tabular-nums">{ronaldo.stats.dri}</span>
              </div>
            </div>
          </div>
        </article>

        {/* LIONEL MESSI — FC BARCELONA 2011-12 */}
        <article
          id="card-messi"
          role="button"
          tabIndex={0}
          aria-pressed={selection.featuredSuperstar === 'messi'}
          onClick={() => {
            soundFx.playConfirm();
            onSelectSuperstar('messi');
          }}
          onKeyDown={(e) =>
            handleCardKeyDown(e, () => {
              soundFx.playConfirm();
              onSelectSuperstar('messi');
            })
          }
          className={`relative h-full min-h-[420px] rounded-lg overflow-hidden bg-dark-surface-container cursor-pointer flex flex-col justify-between transition-transform duration-120 ease-out hover:scale-[1.01] focus-visible:outline-2 focus-visible:outline-electric-blue ${
            selection.featuredSuperstar === 'messi'
              ? 'border-2 border-electric-blue shadow-[0_0_32px_rgba(0,163,255,0.22)]'
              : 'border border-dark-outline-variant hover:border-electric-blue'
          }`}
        >
          {!messiImgErr ? (
            <img
              src={STITCH_IMAGES.messiHero}
              alt="Lionel Messi in 2011-12 FC Barcelona striped kit"
              onError={() => setMessiImgErr(true)}
              className="absolute inset-0 w-full h-full object-cover object-top"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-dark-surface-container-highest via-dark-surface-container to-dark-surface-container-lowest flex items-center justify-center">
              <span className="font-display text-7xl italic text-electric-blue/20">LM10</span>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-dark-surface-container-lowest via-dark-surface-container-lowest/45 to-dark-surface-container-lowest/60" />

          {/* Card Top Telemetry */}
          <header className="relative z-10 p-gutter-md flex items-start justify-between gap-gutter-sm">
            <div className="flex flex-col gap-gutter-xs">
              <span
                className={`inline-flex items-center justify-center px-gutter-md py-gutter-xs rounded-sm font-mono tabular-nums w-fit ${
                  selection.featuredSuperstar === 'messi'
                    ? 'bg-electric-blue text-dark-on-primary-container'
                    : 'bg-dark-surface-container-highest border border-metallic-silver text-dark-on-surface'
                }`}
              >
                <span className="text-mono-stat">{messi.ovr}</span>
              </span>
              <span className="font-label text-label-sm text-metallic-silver uppercase tracking-wider">
                {messi.position} • {messi.nationality}
              </span>
            </div>

            <div className="px-gutter-sm py-gutter-xs rounded-sm bg-dark-surface-container-lowest/90 border border-dark-outline-variant">
              <span className="font-label text-label-sm text-dark-on-surface uppercase">FC Barcelona</span>
            </div>
          </header>

          {/* Card Bottom Identity & Stats */}
          <div className="relative z-10 p-gutter-md flex flex-col gap-gutter-sm">
            <div>
              <p className="font-label text-label-sm text-metallic-silver uppercase tracking-widest">
                Signature: {messi.signatureCelebration}
              </p>
              <h3 className="font-display text-headline-lg text-dark-on-surface uppercase italic tracking-tight">
                {messi.name}
              </h3>
            </div>

            <div className="grid grid-cols-3 gap-gutter-sm pt-gutter-sm border-t border-dark-outline-variant/80">
              <div className="bg-dark-surface-container-lowest/85 rounded-sm p-gutter-sm flex flex-col items-center">
                <span className="font-label text-label-sm text-dark-on-surface-variant uppercase">PAC</span>
                <span className="font-mono text-mono-stat text-dark-on-surface tabular-nums">{messi.stats.pac}</span>
              </div>
              <div className="bg-dark-surface-container-lowest/85 rounded-sm p-gutter-sm flex flex-col items-center">
                <span className="font-label text-label-sm text-dark-on-surface-variant uppercase">SHO</span>
                <span className="font-mono text-mono-stat text-dark-on-surface tabular-nums">{messi.stats.sho}</span>
              </div>
              <div className="bg-dark-surface-container-lowest/85 rounded-sm p-gutter-sm flex flex-col items-center">
                <span className="font-label text-label-sm text-dark-on-surface-variant uppercase">DRI</span>
                <span className="font-mono text-mono-stat text-electric-blue tabular-nums">{messi.stats.dri}</span>
              </div>
            </div>
          </div>
        </article>
      </section>
    </main>
  );
};
