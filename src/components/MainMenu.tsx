import React, { useState } from 'react';
import { CLUB_ORDER, CLUBS, GAME_MODES, PLAYERS, STADIUMS, STITCH_IMAGES } from '../data/gameData';
import { OfflinePackState } from '../hooks/usePWAInstall';
import { CareerSeasonState, ClubId, GameSettings, MatchSelection, ScreenId, SuperstarId } from '../types/game';
import { formatBytes, StorageEstimateInfo } from '../utils/offlineAssets';
import { soundFx } from '../utils/soundFx';
import { AboutCreatorSection } from './AboutCreator';

interface MainMenuProps {
  selection: MatchSelection;
  settings: GameSettings;
  career: CareerSeasonState | null;
  isOnline: boolean;
  canPromptInstall: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  offlineState: OfflinePackState;
  downloadProgress: number;
  completedFiles?: number;
  totalFiles?: number;
  downloadedBytes?: number;
  currentFileLabel?: string;
  storageInsufficient?: boolean;
  storageInfo?: StorageEstimateInfo | null;
  estimatedPackBytes?: number;
  onPromptInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
  onDownloadOfflineGame: () => Promise<void>;
  onSelectSuperstar: (star: SuperstarId) => void;
  onSelectClub: (club: ClubId) => void;
  onUpdateSelection: (patch: Partial<MatchSelection>) => void;
  onNavigate: (screen: ScreenId) => void;
  onStartMatch: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  selection,
  settings,
  career,
  isOnline,
  canPromptInstall,
  isInstalled,
  isIOS,
  offlineState,
  downloadProgress,
  completedFiles = 0,
  totalFiles = 0,
  downloadedBytes = 0,
  currentFileLabel = '',
  storageInsufficient = false,
  storageInfo = null,
  estimatedPackBytes = 28 * 1024 * 1024,
  onPromptInstall,
  onDownloadOfflineGame,
  onSelectSuperstar,
  onSelectClub,
  onUpdateSelection,
  onNavigate,
  onStartMatch,
}) => {
  const [ronaldoImgErr, setRonaldoImgErr] = useState(false);
  const [messiImgErr, setMessiImgErr] = useState(false);
  const [installHelpOpen, setInstallHelpOpen] = useState(false);
  const [creditsOpen, setCreditsOpen] = useState(false);

  const activeGameMode = selection.gameMode ?? 'classic_match';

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
      const outcome = await onPromptInstall();
      if (outcome === 'accepted') {
        void onDownloadOfflineGame();
      }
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
              Featured Matchday • IKFC 2027
            </span>
            <span className="font-mono text-mono-sm text-metallic-silver tabular-nums">
              8 AUTHENTIC CLUBS
            </span>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-headline-lg text-dark-on-surface uppercase tracking-tight">
              Kick Off Match
            </h2>
            <p className="font-body text-body-md text-dark-on-surface-variant text-pretty">
              Command {selectedClub.name} at {selectedStadium.name} with authentic club kits, intelligent teammates, manual switching, and multi-angle goal replays.
            </p>
          </div>

          {/* Quick Club Picker: All 8 Authentic Clubs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {CLUB_ORDER.map((clubId) => {
              const club = CLUBS[clubId];
              const active = selection.userClub === clubId;
              return (
                <button
                  key={clubId}
                  type="button"
                  title={club.name}
                  onClick={() => {
                    soundFx.playClick();
                    onSelectClub(clubId);
                  }}
                  className={`px-2 py-2 rounded border flex items-center justify-between gap-1.5 transition-colors cursor-pointer ${
                    active
                      ? 'bg-dark-surface-container-high border-electric-blue text-dark-on-surface'
                      : 'bg-dark-surface-container-low border-dark-outline-variant text-dark-on-surface-variant hover:border-electric-blue'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-sm border border-white/40 shrink-0"
                    style={{ backgroundColor: club.colors.homePrimary }}
                  />
                  <span className="font-mono text-[11px] font-bold uppercase text-electric-blue truncate">
                    {club.shortCode}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Game Modes Selector */}
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-[11px] text-metallic-silver uppercase tracking-wider">
              Game Modes
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {GAME_MODES.map((gm) => {
                const active = activeGameMode === gm.id;
                return (
                  <button
                    key={gm.id}
                    type="button"
                    title={gm.subtitle}
                    onClick={() => {
                      soundFx.playClick();
                      onUpdateSelection({ gameMode: gm.id });
                    }}
                    className={`px-2 py-2 rounded border flex flex-col items-center gap-1 text-center transition-colors cursor-pointer ${
                      active
                        ? 'bg-electric-blue/15 border-electric-blue text-electric-blue'
                        : 'bg-dark-surface-container-low border-dark-outline-variant text-dark-on-surface-variant hover:border-electric-blue hover:text-dark-on-surface'
                    }`}
                  >
                    <span className="material-symbols-outlined text-base" aria-hidden="true">
                      {gm.icon}
                    </span>
                    <span className="font-label text-[10px] uppercase leading-tight">{gm.title}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary PLAY MATCH / KICK OFF CTA */}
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
              <span className="font-headline text-title-lg uppercase">Kick Off / Play Match</span>
            </span>
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              arrow_forward
            </span>
          </button>

          {/* CAREER MODE CTA */}
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              onNavigate('CAREER');
            }}
            className="w-full inline-flex items-center justify-between px-gutter-md py-3 rounded bg-dark-surface-container-high border border-amber-400/60 text-white hover:border-amber-400 hover:bg-amber-400/10 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-gutter-sm text-left">
              <span className="material-symbols-outlined text-title-lg text-amber-400" aria-hidden="true">
                emoji_events
              </span>
              <span>
                <span className="block font-headline text-sm uppercase tracking-wider text-white">
                  Career Mode • Season League
                </span>
                <span className="block font-label text-[11px] uppercase text-metallic-silver">
                  {career && career.started
                    ? `Season ${career.seasonNumber} • ${CLUBS[career.userClub].shortCode} • ${
                        career.fixtures.filter((f) => f.isUserMatch && f.played).length
                      }/7 Played`
                    : 'League Table • Top Scorers • Trophies'}
                </span>
              </span>
            </span>
            <span className="material-symbols-outlined text-title-md text-amber-400" aria-hidden="true">
              chevron_right
            </span>
          </button>

          {/* ONE-BUTTON INSTALL APP / DOWNLOAD OFFLINE / CREDITS */}
          {isInstalled ? (
            <div className="flex flex-col gap-2">
              <div className="rounded bg-pitch-green/12 border border-pitch-green/60 px-3 py-2.5 text-xs font-body text-pitch-green flex flex-col gap-1">
                <div className="flex items-center gap-2 font-display font-bold tracking-wider uppercase text-sm">
                  <span className="material-symbols-outlined text-base shrink-0" aria-hidden="true">offline_pin</span>
                  <span>{offlineState === 'ready' ? 'Your Game Is Ready! You Can Now Play Offline' : 'OFFLINE – YOU CAN PLAY!'}</span>
                </div>
                <p className="text-[11px] text-emerald-100/90 leading-snug">
                  {totalFiles > 0
                    ? `${completedFiles}/${totalFiles} assets verified locally (${formatBytes(downloadedBytes)}).`
                    : 'All core game assets are stored locally for offline play.'}
                  {storageInfo && storageInfo.availableBytes > 0
                    ? ` Storage free: ${formatBytes(storageInfo.availableBytes)}.`
                    : ''}
                </p>
              </div>
              {offlineState === 'downloading' && (
                <div className="flex flex-col gap-1">
                  <div className="w-full h-1.5 rounded-full bg-dark-surface-container-lowest overflow-hidden">
                    <div
                      className="h-full bg-electric-blue transition-all duration-150"
                      style={{ width: `${downloadProgress}%` }}
                    />
                  </div>
                  <p className="text-[10px] font-mono text-metallic-silver truncate">
                    {currentFileLabel} ({completedFiles}/{totalFiles} • {formatBytes(downloadedBytes)})
                  </p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playConfirm();
                    onDownloadOfflineGame();
                  }}
                  className="px-3 py-2 rounded border bg-dark-surface-container-low border-dark-outline-variant text-metallic-silver hover:border-electric-blue hover:text-white flex items-center justify-center gap-1.5 font-label text-[11px] uppercase cursor-pointer"
                >
                  <span className="material-symbols-outlined text-base" aria-hidden="true">
                    {offlineState === 'ready' ? 'download_done' : 'download'}
                  </span>
                  <span>
                    {offlineState === 'downloading'
                      ? `Downloading ${downloadProgress}%`
                      : offlineState === 'ready'
                      ? 'Verified Offline'
                      : 'Download All Assets'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setCreditsOpen(true);
                  }}
                  className="px-3 py-2 rounded border bg-dark-surface-container-low border-dark-outline-variant text-metallic-silver hover:border-electric-blue hover:text-white flex items-center justify-center gap-1.5 font-label text-[11px] uppercase cursor-pointer"
                >
                  <span className="material-symbols-outlined text-base" aria-hidden="true">info</span>
                  <span>About</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="sm:col-span-2 px-3 py-2.5 rounded border bg-electric-blue/15 border-electric-blue text-electric-blue hover:bg-electric-blue/25 flex items-center justify-center gap-1.5 font-label text-xs font-bold uppercase transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    install_mobile
                  </span>
                  <span>
                    {offlineState === 'downloading'
                      ? `Downloading ${downloadProgress}%`
                      : 'INSTALL APP'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setCreditsOpen(true);
                  }}
                  className="px-3 py-2.5 rounded border bg-dark-surface-container-low border-dark-outline-variant text-metallic-silver hover:border-electric-blue hover:text-white flex items-center justify-center gap-1.5 font-label text-xs uppercase transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    info
                  </span>
                  <span>About</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-metallic-silver px-0.5">
                <span>
                  Offline Pack: ~{formatBytes(estimatedPackBytes)}
                  {totalFiles > 0 ? ` • ${completedFiles}/${totalFiles} files` : ''}
                </span>
                {storageInfo && storageInfo.availableBytes > 0 && (
                  <span>Free: {formatBytes(storageInfo.availableBytes)}</span>
                )}
              </div>

              {offlineState === 'idle' && (
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playConfirm();
                    void onDownloadOfflineGame();
                  }}
                  className="w-full px-3 py-2 rounded border bg-dark-surface-container-low border-dark-outline-variant hover:border-electric-blue text-metallic-silver hover:text-white flex items-center justify-center gap-1.5 font-label text-[11px] uppercase cursor-pointer transition-colors"
                >
                  <span className="material-symbols-outlined text-base" aria-hidden="true">download_for_offline</span>
                  <span>Download Game For Offline Play</span>
                </button>
              )}

              {offlineState === 'downloading' && (
                <div className="flex flex-col gap-1">
                  <div className="w-full h-1.5 rounded-full bg-dark-surface-container-lowest overflow-hidden">
                    <div
                      className="h-full bg-electric-blue transition-all duration-150"
                      style={{ width: `${downloadProgress}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono text-metallic-silver gap-2">
                    <span className="truncate">{currentFileLabel || 'Downloading assets...'}</span>
                    <span className="shrink-0">{downloadProgress}% • {formatBytes(downloadedBytes)}</span>
                  </div>
                </div>
              )}

              {offlineState === 'ready' && (
                <div className="rounded bg-pitch-green/10 border border-pitch-green/50 px-3 py-2 text-xs font-body text-pitch-green flex flex-col gap-0.5">
                  <div className="flex items-center gap-2 font-bold uppercase">
                    <span className="material-symbols-outlined text-base" aria-hidden="true">check_circle</span>
                    <span>Your Game Is Ready! You Can Now Play Offline</span>
                  </div>
                  <span className="text-[11px] text-emerald-100/90">
                    {completedFiles}/{totalFiles} files verified locally ({formatBytes(downloadedBytes)}).
                  </span>
                </div>
              )}

              {offlineState === 'error' && (
                <div className="rounded bg-card-red/10 border border-card-red/50 px-3 py-2 text-xs font-body text-card-red flex items-center justify-between gap-2">
                  <span>
                    {storageInsufficient
                      ? 'Not enough storage space. Free up space and retry.'
                      : currentFileLabel || 'Offline download paused.'}
                  </span>
                  <button
                    type="button"
                    onClick={() => void onDownloadOfflineGame()}
                    className="underline font-semibold shrink-0 cursor-pointer"
                  >
                    Resume
                  </button>
                </div>
              )}

              {installHelpOpen && (
                <div className="rounded bg-dark-surface-container-lowest border border-electric-blue/60 p-3 text-xs font-body text-dark-on-surface-variant flex items-start justify-between gap-2">
                  <p>
                    {isIOS
                      ? 'On iPhone / iPad Safari: tap Share, then select "Add to Home Screen" to install IKFC 2027 for offline full-screen play.'
                      : 'Open your browser menu and select "Install IKFC 2027" or "Add to Home Screen" to install the game for offline play.'}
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

      {/* OFFICIAL OWNER PROFILE SECTION (Cols 1-12) */}
      <div className="col-span-12">
        <AboutCreatorSection />
      </div>

      {/* ABOUT / OWNER CREDITS MODAL */}
      {creditsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="About the Creator"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCreditsOpen(false);
          }}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-2xl rounded-xl bg-dark-surface-container border border-amber-300/45 p-5 flex flex-col gap-4 shadow-2xl">
            <AboutCreatorSection compact />
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                setCreditsOpen(false);
              }}
              className="w-full py-2.5 rounded-lg bg-electric-blue text-dark-on-primary-container font-headline text-sm uppercase hover:brightness-110 cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </main>
  );
};
