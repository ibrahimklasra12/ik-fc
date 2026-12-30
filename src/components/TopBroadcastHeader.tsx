import React from 'react';
import { CLUBS } from '../data/gameData';
import { OfflinePackState, UpdateCheckState } from '../hooks/usePWAInstall';
import { ClubId, GameSettings, ScreenId } from '../types/game';
import { soundFx } from '../utils/soundFx';

interface TopBroadcastHeaderProps {
  currentScreen: ScreenId;
  userClub: ClubId;
  opponentClub?: ClubId;
  settings: GameSettings;
  isOnline: boolean;
  offlineState: OfflinePackState;
  isInstalled: boolean;
  updateState: UpdateCheckState;
  updateProgress: number;
  updateMessage: string;
  onCheckUpdates: () => void;
  onApplyUpdate: () => void;
  onDismissUpdate: () => void;
  onNavigate: (screen: ScreenId) => void;
  onToggleSound: () => void;
  showAdminLogout?: boolean;
  onAdminLogout?: () => void;
  onOpenAdminPanel?: () => void;
}

export const TopBroadcastHeader: React.FC<TopBroadcastHeaderProps> = ({
  currentScreen,
  userClub,
  opponentClub,
  settings,
  isOnline,
  offlineState,
  isInstalled,
  updateState,
  updateProgress,
  updateMessage,
  onCheckUpdates,
  onApplyUpdate,
  onDismissUpdate,
  onNavigate,
  onToggleSound,
  showAdminLogout = false,
  onAdminLogout,
  onOpenAdminPanel,
}) => {
  const homeClub = CLUBS[userClub] ?? CLUBS.real_madrid;
  const fallbackOpp: ClubId = userClub === 'real_madrid' ? 'fc_barcelona' : 'real_madrid';
  const awayClub =
    opponentClub && opponentClub !== userClub && CLUBS[opponentClub]
      ? CLUBS[opponentClub]
      : CLUBS[fallbackOpp];

  return (
    <header className="relative z-20 w-full px-4 sm:px-page-margin pt-gutter-md sm:pt-gutter-lg pb-gutter-md flex flex-col gap-2 border-b border-dark-outline-variant/60 bg-dark-surface-container-lowest/92">
      <div className="w-full flex flex-wrap items-center justify-between gap-gutter-md">
        {/* Brand Crest & Franchise Title */}
        <div className="flex items-center gap-gutter-md">
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              onNavigate('MAIN_MENU');
            }}
            aria-label="Return to Main Menu"
            className="w-12 h-12 rounded-md bg-dark-surface-container-high border border-electric-blue/60 flex items-center justify-center shrink-0 hover:border-electric-blue transition-colors focus-visible:outline-2 focus-visible:outline-electric-blue cursor-pointer"
          >
            <svg viewBox="0 0 40 40" className="w-8 h-8" aria-hidden="true">
              <polygon points="20,2 36,10 32,30 20,38 8,30 4,10" fill="#080E1D" stroke="#B9C8DE" strokeWidth="2" />
              <polygon points="20,6 31,12 28,27 20,33 12,27 9,12" fill="none" stroke="#00A3FF" strokeWidth="1.5" />
              <path
                d="M15 14 L15 26 M20 14 L20 26 M20 20 L26 14 M20 20 L26 26"
                stroke="#DDE2F8"
                strokeWidth="2.4"
                strokeLinecap="square"
                fill="none"
              />
            </svg>
          </button>

          <div className="flex flex-col">
            <div className="flex items-center gap-gutter-sm flex-wrap">
              <h1 className="font-display text-2xl sm:text-headline-lg text-dark-on-surface uppercase italic tracking-tight">
                IKFC 2027
              </h1>
              <span className="inline-flex items-center shrink-0 px-gutter-sm py-gutter-xs rounded-sm bg-electric-blue/15 border border-electric-blue/60 text-electric-blue font-label uppercase tracking-wider whitespace-nowrap">
                <span className="text-label-sm">EDITION 2027</span>
              </span>
            </div>
            <p className="font-label text-label-sm text-dark-on-surface-variant uppercase tracking-widest">
              OWNER: IBRAHIM KLASRA • VERSION 1.0 • LAUNCH: 1 JAN 2027
            </p>
          </div>
        </div>

        {/* Center Matchup & Control Mode Telemetry */}
        <div className="hidden xl:flex items-center gap-gutter-md bg-dark-surface-container border border-dark-outline-variant rounded-md px-gutter-md py-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <span
              className="inline-block w-2.5 h-2.5 rounded-full border border-white/40"
              style={{ backgroundColor: homeClub.colors.homePrimary }}
              aria-hidden="true"
            />
            <span className="font-label text-label-lg text-dark-on-surface uppercase whitespace-nowrap">
              {homeClub.name}
            </span>
            <span className="font-label text-label-sm text-electric-blue uppercase">vs</span>
            <span className="font-label text-label-lg text-dark-on-surface uppercase whitespace-nowrap">
              {awayClub.name}
            </span>
          </div>
          <span className="h-4 w-px bg-dark-outline-variant" aria-hidden="true" />
          <div className="flex items-center gap-gutter-xs text-metallic-silver">
            <span className="material-symbols-outlined text-title-md text-electric-blue" aria-hidden="true">
              swap_horiz
            </span>
            <span className="font-label text-label-sm uppercase whitespace-nowrap">
              Switch: Manual Only
            </span>
          </div>
        </div>

        {/* Right Utility Actions, Check Updates & Offline Status */}
        <div className="flex items-center gap-gutter-sm flex-wrap">
          {currentScreen !== 'MAIN_MENU' && (
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onNavigate('MAIN_MENU');
              }}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-2.5 rounded bg-dark-surface-container-high border border-dark-outline-variant text-dark-on-surface font-label text-label-sm uppercase hover:border-electric-blue hover:text-electric-blue transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                arrow_back
              </span>
              <span>Main Menu</span>
            </button>
          )}

          {/* Small top CHECK UPDATES button shown after installation */}
          {(isInstalled || offlineState === 'ready') && (
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                if (updateState === 'available') {
                  onApplyUpdate();
                } else {
                  onCheckUpdates();
                }
              }}
              disabled={updateState === 'checking' || updateState === 'downloading' || updateState === 'ready_to_reload'}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded border font-label text-[11px] uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                updateState === 'available'
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200 hover:bg-amber-500/30'
                  : 'bg-dark-surface-container-high border-electric-blue/55 text-electric-blue hover:border-electric-blue'
              }`}
            >
              <span className="material-symbols-outlined text-sm" aria-hidden="true">
                {updateState === 'available' ? 'system_update' : 'refresh'}
              </span>
              <span>
                {updateState === 'checking'
                  ? 'CHECKING...'
                  : updateState === 'downloading'
                  ? `UPDATING ${updateProgress}%`
                  : updateState === 'available'
                  ? 'INSTALL UPDATE'
                  : 'CHECK UPDATES'}
              </span>
            </button>
          )}

          {/* Offline / Online Status Indicator */}
          <div
            className={`flex items-center gap-1.5 px-3 py-2 rounded border whitespace-nowrap shrink-0 ${
              !isOnline
                ? 'bg-dark-tertiary/15 border-dark-tertiary text-dark-tertiary'
                : offlineState === 'ready' || isInstalled
                ? 'bg-pitch-green/15 border-pitch-green/60 text-pitch-green'
                : offlineState === 'error'
                ? 'bg-card-red/15 border-card-red/60 text-card-red'
                : 'bg-dark-surface-container border-dark-outline-variant text-metallic-silver'
            }`}
          >
            <span className="material-symbols-outlined text-base" aria-hidden="true">
              {!isOnline
                ? 'cloud_off'
                : offlineState === 'ready' || isInstalled
                ? 'offline_pin'
                : offlineState === 'error'
                ? 'error_outline'
                : 'wifi'}
            </span>
            <span className="font-label text-label-sm uppercase">
              {!isOnline
                ? 'Offline Play'
                : offlineState === 'ready' || isInstalled
                ? 'Offline Ready'
                : offlineState === 'error'
                ? 'Retry Offline'
                : 'Online'}
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={settings.soundEnabled ? 'Mute Audio' : 'Unmute Audio'}
            title={settings.soundEnabled ? 'Audio On' : 'Audio Muted'}
            className={`inline-flex items-center justify-center w-11 h-11 rounded bg-dark-surface-container-high border transition-colors duration-120 ease-out active:scale-95 cursor-pointer ${
              settings.soundEnabled
                ? 'border-dark-outline-variant text-metallic-silver hover:text-electric-blue hover:border-electric-blue'
                : 'border-card-red/60 text-card-red hover:border-card-red'
            }`}
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              {settings.soundEnabled ? 'volume_up' : 'volume_off'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              onNavigate(currentScreen === 'SETTINGS' ? 'MAIN_MENU' : 'SETTINGS');
            }}
            aria-label="Open Settings"
            title="Graphics, Music, Sound & Game Controls"
            className={`inline-flex items-center justify-center w-11 h-11 rounded border transition-colors duration-120 ease-out active:scale-95 cursor-pointer ${
              currentScreen === 'SETTINGS'
                ? 'bg-electric-blue border-electric-blue text-dark-on-primary-container'
                : 'bg-dark-surface-container-high border-dark-outline-variant text-metallic-silver hover:text-electric-blue hover:border-electric-blue'
            }`}
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              settings
            </span>
          </button>

          {showAdminLogout && onOpenAdminPanel && (
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onOpenAdminPanel();
              }}
              title="Open Global Admin Assistant & Player Tracker"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-electric-blue/55 bg-electric-blue/15 hover:bg-electric-blue/25 text-electric-blue font-label text-[11px] font-bold uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <span className="material-symbols-outlined text-sm" aria-hidden="true">
                support_agent
              </span>
              <span>Admin Panel</span>
            </button>
          )}

          {showAdminLogout && onAdminLogout && (
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onAdminLogout();
              }}
              title="Log out of Admin mode (available until Dec 31, 2026 PKT)"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-amber-400/55 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 font-label text-[11px] font-bold uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <span className="material-symbols-outlined text-sm" aria-hidden="true">
                logout
              </span>
              <span>Admin Logout</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Update Status Notification Banner (non-blocking, preserves saved data) */}
      {updateMessage && updateState !== 'idle' && (
        <div
          className={`w-full rounded px-3 py-1.5 border flex items-center justify-between gap-3 text-xs font-body ${
            updateState === 'available'
              ? 'bg-amber-500/15 border-amber-400/70 text-amber-200'
              : updateState === 'up_to_date'
              ? 'bg-pitch-green/12 border-pitch-green/60 text-pitch-green'
              : updateState === 'error'
              ? 'bg-card-red/12 border-card-red/60 text-card-red'
              : 'bg-electric-blue/12 border-electric-blue/50 text-electric-blue'
          }`}
        >
          <span className="flex items-center gap-2">
            <span className="material-symbols-outlined text-sm" aria-hidden="true">
              {updateState === 'up_to_date'
                ? 'check_circle'
                : updateState === 'available'
                ? 'system_update'
                : updateState === 'error'
                ? 'error'
                : 'sync'}
            </span>
            <span>{updateMessage}</span>
          </span>
          <div className="flex items-center gap-2 shrink-0">
            {updateState === 'available' && (
              <button
                type="button"
                onClick={onApplyUpdate}
                className="px-2.5 py-1 rounded bg-amber-400 text-[#080E1D] font-label text-[10px] font-bold uppercase cursor-pointer"
              >
                Install Update
              </button>
            )}
            <button
              type="button"
              onClick={onDismissUpdate}
              aria-label="Dismiss update status"
              className="opacity-75 hover:opacity-100 cursor-pointer"
            >
              <span className="material-symbols-outlined text-sm">close</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
