import React, { useState } from 'react';
import { OfflinePackState } from '../hooks/usePWAInstall';
import { formatBytes } from '../utils/offlineAssets';
import { soundFx } from '../utils/soundFx';
import { IKFC27Logo } from './IKFC27Logo';

interface MainMenuProps {
  playerName: string;
  soundEnabled: boolean;
  isOnline: boolean;
  canPromptInstall: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  offlineState: OfflinePackState;
  downloadProgress: number;
  downloadedBytes: number;
  currentFileLabel: string;
  storageInsufficient: boolean;
  isAdminLoggedIn: boolean;
  onToggleSound: () => void;
  onStartGame: () => void;
  onInstallAppAndPack: () => Promise<void>;
  onOpenAdminAssistant: () => void;
  onOpenAdminAuth: () => void;
  onAdminLogout: () => void;
}

/**
 * Clean, single-screen AAA mobile-first Main Menu for IK FC 27.
 * - Fits 100% inside one screen (no scrolling required).
 * - Zero Ronaldo/Messi imagery on the main menu.
 * - Two primary actions only: START GAME + unified INSTALL APP.
 */
export const MainMenu: React.FC<MainMenuProps> = ({
  playerName,
  soundEnabled,
  isOnline,
  isInstalled,
  isIOS,
  offlineState,
  downloadProgress,
  downloadedBytes,
  currentFileLabel,
  storageInsufficient,
  isAdminLoggedIn,
  onToggleSound,
  onStartGame,
  onInstallAppAndPack,
  onOpenAdminAssistant,
  onOpenAdminAuth,
  onAdminLogout,
}) => {
  const [showInstallModal, setShowInstallModal] = useState(false);

  const greetingName = playerName.trim().toUpperCase();
  const isReadyOffline = offlineState === 'ready';
  const isDownloading = offlineState === 'downloading';

  const handleInstallClick = async () => {
    soundFx.playClick();
    setShowInstallModal(true);
    if (!isReadyOffline && !isDownloading) {
      await onInstallAppAndPack();
    }
  };

  return (
    <main className="relative z-10 h-[100dvh] w-full overflow-hidden flex flex-col justify-between px-5 sm:px-10 py-5 sm:py-7 select-none">
      {/* Subtle Top Utility Row (Mute + Private Owner Icon Only) */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[11px] font-label uppercase tracking-[0.22em] text-white/75">
          <span
            className={`w-2 h-2 rounded-full ${isReadyOffline || isOnline ? 'bg-emerald-400' : 'bg-[#FBBF24]'}`}
            aria-hidden="true"
          />
          <span>{isReadyOffline ? 'Offline Ready' : isOnline ? 'Online' : 'Offline Mode'}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              onToggleSound();
            }}
            aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full bg-[#0A101E]/75 border border-white/15 text-white/90 hover:border-[#FBBF24]/70 hover:text-[#FBBF24] transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-xl" aria-hidden="true">
              {soundEnabled ? 'volume_up' : 'volume_off'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              if (isAdminLoggedIn) {
                onOpenAdminAssistant();
              } else {
                onOpenAdminAuth();
              }
            }}
            aria-label={isAdminLoggedIn ? 'Open Private AI Admin Assistant' : 'Owner Admin Login'}
            title={isAdminLoggedIn ? 'Private AI Admin Assistant' : 'Owner Login'}
            className={`min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full border transition-colors cursor-pointer ${
              isAdminLoggedIn
                ? 'bg-[#FBBF24]/20 border-[#FBBF24]/70 text-[#FDE68A]'
                : 'bg-[#0A101E]/75 border-white/15 text-white/70 hover:border-[#FBBF24]/60 hover:text-[#FBBF24]'
            }`}
          >
            <span className="material-symbols-outlined text-xl" aria-hidden="true">
              {isAdminLoggedIn ? 'support_agent' : 'lock'}
            </span>
          </button>

          {isAdminLoggedIn && (
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onAdminLogout();
              }}
              aria-label="Logout Admin"
              title="Logout Admin"
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full bg-[#0A101E]/75 border border-white/15 text-white/70 hover:border-rose-400/70 hover:text-rose-300 transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-xl" aria-hidden="true">
                logout
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Centered Hero Identity & Exactly Two Clean Actions */}
      <div className="flex flex-col items-center text-center gap-6 sm:gap-8 my-auto w-full max-w-md mx-auto">
        <div className="flex flex-col items-center gap-2.5">
          <IKFC27Logo size="hero" showTagline />
          {greetingName && (
            <div className="mt-1 flex flex-col items-center gap-0.5">
              <p className="font-display text-sm sm:text-base font-black italic uppercase tracking-[0.18em] text-[#FBBF24]">
                WELCOME, MR. {greetingName}!
              </p>
              <p className="font-label text-[10px] sm:text-xs uppercase tracking-[0.26em] text-white/70">
                YOUR FOOTBALL JOURNEY STARTS HERE.
              </p>
            </div>
          )}
        </div>

        <nav aria-label="Main Menu" className="w-full flex flex-col gap-3.5">
          {/* Primary Hero CTA: START GAME */}
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              onStartGame();
            }}
            className="w-full min-h-[64px] px-7 py-4 rounded-2xl bg-gradient-to-r from-[#F59E0B] via-[#FDE68A] to-white text-[#050811] flex items-center justify-center gap-3 shadow-[0_18px_50px_rgba(251,191,36,0.34)] hover:scale-[1.02] active:scale-[0.98] transition-transform duration-150 cursor-pointer"
          >
            <span className="material-symbols-outlined text-3xl text-[#92400E]" aria-hidden="true">
              sports_soccer
            </span>
            <span className="font-display text-2xl sm:text-3xl font-black italic uppercase tracking-wider">
              START GAME
            </span>
          </button>

          {/* Single Unified Option: INSTALL APP (PWA Install + Complete Offline Game Pack) */}
          <button
            type="button"
            onClick={() => void handleInstallClick()}
            className={`w-full min-h-[54px] px-6 py-3.5 rounded-2xl border flex items-center justify-center gap-3 transition-colors duration-150 cursor-pointer ${
              isReadyOffline
                ? 'bg-emerald-500/15 border-emerald-400/55 text-emerald-200 hover:bg-emerald-500/22'
                : 'bg-[#0A101E]/85 border-white/25 hover:border-[#FBBF24]/75 text-white hover:bg-[#11192E]'
            }`}
          >
            <span className="material-symbols-outlined text-xl" aria-hidden="true">
              {isReadyOffline ? 'verified' : isDownloading ? 'downloading' : 'install_mobile'}
            </span>
            <span className="font-display text-base sm:text-lg font-black italic uppercase tracking-wider">
              {isDownloading
                ? `INSTALLING... ${downloadProgress}%`
                : isReadyOffline
                ? 'READY TO PLAY OFFLINE'
                : 'INSTALL APP'}
            </span>
          </button>
        </nav>
      </div>

      {/* Minimal Bottom Signature */}
      <footer className="text-center font-label text-[10px] sm:text-[11px] uppercase tracking-[0.28em] text-white/50">
        IBRAHIM KLASRA FOOTBALL CLUB • IK FC 27
      </footer>

      {/* Unified Install App & Offline Download Progress Modal */}
      {showInstallModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Install IK FC 27 App"
          onClick={() => setShowInstallModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#FBBF24]/40 bg-[#0A101E] p-6 shadow-2xl flex flex-col gap-4 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 text-left">
              <div>
                <h3 className="font-display text-2xl font-black italic uppercase text-white">
                  {isReadyOffline ? 'IK FC 27 IS READY TO PLAY OFFLINE!' : 'INSTALL APP'}
                </h3>
                <p className="mt-1 font-body text-xs text-[#CBD5E1]">
                  {isReadyOffline
                    ? 'Your complete game has been installed. Enjoy playing without an internet connection!'
                    : 'Install IK FC 27 and download all 3D players, stadiums, textures, audio, and menus for offline play.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowInstallModal(false)}
                aria-label="Close"
                className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-white cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#050811] p-4 flex flex-col gap-2 text-left">
              <div className="flex items-center justify-between text-xs">
                <span className="font-label uppercase text-[#CBD5E1] truncate pr-2">
                  {isReadyOffline
                    ? 'All essential files verified'
                    : currentFileLabel || 'Preparing offline package...'}
                </span>
                <span className="font-mono font-bold text-[#FBBF24] tabular-nums">
                  {isReadyOffline ? '100%' : `${downloadProgress}%`}
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-[width] duration-300 ${
                    isReadyOffline
                      ? 'bg-emerald-400'
                      : 'bg-gradient-to-r from-[#F59E0B] via-[#FDE68A] to-white'
                  }`}
                  style={{ width: `${isReadyOffline ? 100 : Math.max(3, downloadProgress)}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono text-[#94A3B8]">
                <span>{isInstalled ? 'Home screen app installed' : isIOS ? 'iOS: Share → Add to Home Screen' : 'Standalone App'}</span>
                <span>{formatBytes(downloadedBytes)}</span>
              </div>
              {storageInsufficient && (
                <p className="text-xs text-rose-400 mt-1">
                  Insufficient storage space. Free up device storage and tap Resume Installation.
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2">
              {!isReadyOffline && !isDownloading && (
                <button
                  type="button"
                  onClick={() => void onInstallAppAndPack()}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#FBBF24] text-[#050811] font-display text-xs font-black italic uppercase cursor-pointer"
                >
                  {downloadProgress > 0 ? 'RESUME INSTALLATION' : 'DOWNLOAD & INSTALL'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowInstallModal(false)}
                className="min-h-[44px] px-5 py-2 rounded-xl border border-white/20 text-white font-display text-xs font-black italic uppercase cursor-pointer"
              >
                {isReadyOffline ? 'PLAY NOW' : 'CLOSE'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
