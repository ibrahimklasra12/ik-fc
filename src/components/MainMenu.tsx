import React, { useState } from 'react';
import { AboutCreatorModal } from './AboutCreator';
import { IKFC27Logo } from './IKFC27Logo';
import { CLUBS, STITCH_IMAGES } from '../data/gameData';
import { OfflinePackState, UpdateCheckState } from '../hooks/usePWAInstall';
import { MatchSelection, ScreenId, SuperstarId } from '../types/game';
import { soundFx } from '../utils/soundFx';

interface MainMenuProps {
  selection: MatchSelection;
  isOnline: boolean;
  canPromptInstall: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  offlineState: OfflinePackState;
  updateState: UpdateCheckState;
  canUseAdmin: boolean;
  isAdminLoggedIn: boolean;
  onPromptInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
  onSelectSuperstar: (star: SuperstarId) => void;
  onNavigate: (screen: ScreenId) => void;
  onOpenAdminAssistant: () => void;
  onOpenAdminAuth: () => void;
  onAdminLogout: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  selection,
  isOnline,
  canPromptInstall,
  isInstalled,
  isIOS,
  offlineState,
  updateState,
  canUseAdmin,
  isAdminLoggedIn,
  onPromptInstall,
  onSelectSuperstar,
  onNavigate,
  onOpenAdminAssistant,
  onOpenAdminAuth,
  onAdminLogout,
}) => {
  const [showInstallGuide, setShowInstallGuide] = useState(false);
  const [showAboutCreator, setShowAboutCreator] = useState(false);
  const [imgErr, setImgErr] = useState<Record<string, boolean>>({});

  const activeClub = CLUBS[selection.userClub] ?? CLUBS.real_madrid;

  const handleInstallClick = async () => {
    soundFx.playClick();
    if (isInstalled) {
      setShowInstallGuide(true);
      return;
    }
    if (canPromptInstall) {
      const outcome = await onPromptInstall();
      if (outcome === 'unavailable') {
        setShowInstallGuide(true);
      }
      return;
    }
    setShowInstallGuide(true);
  };

  return (
    <main className="relative z-10 w-full max-w-[1440px] mx-auto flex-1 px-4 sm:px-8 lg:px-12 py-6 sm:py-8 flex flex-col justify-between gap-8 scroll-surface">
      {/* Main AAA Split Showcase */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center my-auto">
        {/* LEFT COLUMN: Original IKFC 27 Logo & 5-Item Command Rail */}
        <section className="lg:col-span-5 xl:col-span-5 flex flex-col gap-7">
          <div className="flex flex-col gap-3">
            <IKFC27Logo size="hero" showTagline />
            <p className="font-body text-sm sm:text-base text-[#CBD5E1] max-w-md leading-relaxed">
              Next-generation 3D football with authentic clubs, manual player switching, Career Mode, replays, and full offline play.
            </p>
          </div>

          {/* 5 Primary Menu Buttons — Clean, Uncluttered AAA Hierarchy */}
          <nav aria-label="Main Game Menu" className="flex flex-col gap-2.5 w-full max-w-sm">
            {/* 1. START GAME — Largest Primary Hero Button */}
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onNavigate('GAME_MODES');
              }}
              className="w-full min-h-[60px] px-6 py-4 rounded-xl bg-gradient-to-r from-white via-[#F1F5F9] to-[#FEF3C7] text-[#050811] flex items-center justify-between gap-4 shadow-[0_14px_38px_rgba(255,255,255,0.16)] hover:shadow-[0_16px_44px_rgba(251,191,36,0.3)] hover:scale-[1.01] active:scale-[0.99] transition-transform duration-150 cursor-pointer"
            >
              <span className="flex items-center gap-3">
                <span className="material-symbols-outlined text-2xl sm:text-3xl text-[#B45309]" aria-hidden="true">
                  play_arrow
                </span>
                <span className="font-display text-xl sm:text-2xl font-black italic uppercase tracking-wide whitespace-nowrap">
                  Start Game
                </span>
              </span>
              <span className="material-symbols-outlined text-xl text-[#050811]/70" aria-hidden="true">
                chevron_right
              </span>
            </button>

            {/* 2. UPDATES */}
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onNavigate('UPDATES');
              }}
              className="w-full min-h-[50px] px-5 py-3 rounded-lg bg-[#0A101E]/85 border border-white/15 hover:border-[#FBBF24]/70 hover:bg-[#11192E] text-white flex items-center justify-between gap-3 transition-colors duration-150 cursor-pointer"
            >
              <span className="flex items-center gap-3">
                <span className="material-symbols-outlined text-xl text-[#FBBF24]" aria-hidden="true">
                  system_update
                </span>
                <span className="font-display text-sm sm:text-base font-extrabold italic uppercase tracking-wider whitespace-nowrap">
                  Updates
                </span>
              </span>
              <span className="font-mono text-[11px] uppercase text-[#94A3B8]">
                {updateState === 'available'
                  ? 'New'
                  : offlineState === 'ready'
                  ? 'Ready'
                  : 'v1.0.0'}
              </span>
            </button>

            {/* 3. INSTALL APP (Separate from Offline Asset Download) */}
            <button
              type="button"
              onClick={() => void handleInstallClick()}
              className="w-full min-h-[50px] px-5 py-3 rounded-lg bg-[#0A101E]/85 border border-white/15 hover:border-white/50 hover:bg-[#11192E] text-white flex items-center justify-between gap-3 transition-colors duration-150 cursor-pointer"
            >
              <span className="flex items-center gap-3">
                <span className="material-symbols-outlined text-xl text-[#CBD5E1]" aria-hidden="true">
                  {isInstalled ? 'verified' : 'install_mobile'}
                </span>
                <span className="font-display text-sm sm:text-base font-extrabold italic uppercase tracking-wider whitespace-nowrap">
                  {isInstalled ? 'App Installed' : 'Install App'}
                </span>
              </span>
              <span className="font-mono text-[11px] uppercase text-[#94A3B8]">
                {isInstalled ? 'Ready' : isIOS ? 'iOS' : 'PWA'}
              </span>
            </button>

            {/* 4. ADMIN ASSISTANT */}
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onOpenAdminAssistant();
              }}
              className="w-full min-h-[50px] px-5 py-3 rounded-lg bg-[#0A101E]/85 border border-white/15 hover:border-[#FBBF24]/70 hover:bg-[#11192E] text-white flex items-center justify-between gap-3 transition-colors duration-150 cursor-pointer"
            >
              <span className="flex items-center gap-3">
                <span className="material-symbols-outlined text-xl text-[#CBD5E1]" aria-hidden="true">
                  support_agent
                </span>
                <span className="font-display text-sm sm:text-base font-extrabold italic uppercase tracking-wider whitespace-nowrap">
                  Admin Assistant
                </span>
              </span>
              <span className="font-mono text-[11px] uppercase text-[#94A3B8]">
                {isAdminLoggedIn ? 'Active' : canUseAdmin ? 'Locked' : 'Info'}
              </span>
            </button>

            {/* 5. ADMIN LOGIN / LOGOUT (Available until Dec 31, 2026 PKT) */}
            {canUseAdmin && (
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  if (isAdminLoggedIn) {
                    onAdminLogout();
                  } else {
                    onOpenAdminAuth();
                  }
                }}
                className={`w-full min-h-[50px] px-5 py-3 rounded-lg border flex items-center justify-between gap-3 transition-colors duration-150 cursor-pointer ${
                  isAdminLoggedIn
                    ? 'bg-[#FBBF24]/12 border-[#FBBF24]/55 text-[#FDE68A] hover:bg-[#FBBF24]/20'
                    : 'bg-[#0A101E]/85 border-white/15 hover:border-[#FBBF24]/60 hover:bg-[#11192E] text-[#CBD5E1] hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <span className="material-symbols-outlined text-xl" aria-hidden="true">
                    {isAdminLoggedIn ? 'logout' : 'admin_panel_settings'}
                  </span>
                  <span className="font-display text-sm sm:text-base font-extrabold italic uppercase tracking-wider whitespace-nowrap">
                    {isAdminLoggedIn ? 'Admin Logout' : 'Admin Login'}
                  </span>
                </span>
                <span className="font-mono text-[11px] uppercase opacity-80">
                  {isAdminLoggedIn ? 'Signed In' : 'Owner'}
                </span>
              </button>
            )}
          </nav>

          {/* Compact Status Line (No Pill Clutter) */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-label uppercase tracking-wider text-[#94A3B8]">
            <span className={isOnline ? 'text-[#CBD5E1]' : 'text-[#FBBF24]'}>
              {isOnline ? 'Online Ready' : 'Offline Mode'}
            </span>
            <span className="text-white/25">•</span>
            <span>Club: {activeClub.name}</span>
            <span className="text-white/25">•</span>
            <span>Manual Switch</span>
          </div>
        </section>

        {/* RIGHT COLUMN: Iconic Superstar Split Showcase Using Local Uploaded Art */}
        <section className="lg:col-span-7 xl:col-span-7 grid grid-cols-2 gap-3 sm:gap-5 h-[360px] sm:h-[440px] lg:h-[500px]">
          {/* Ronaldo Card */}
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              onSelectSuperstar('ronaldo');
            }}
            className={`group relative h-full w-full rounded-xl overflow-hidden text-left border transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24] ${
              selection.featuredSuperstar === 'ronaldo'
                ? 'border-[#FBBF24]/80 shadow-[0_20px_50px_rgba(245,158,11,0.2)]'
                : 'border-white/15 hover:border-white/40'
            }`}
          >
            {!imgErr.ronaldo ? (
              <img
                src={STITCH_IMAGES.ronaldoHero}
                alt="Cristiano Ronaldo — Real Madrid #7"
                onError={() => setImgErr((p) => ({ ...p, ronaldo: true }))}
                className="w-full h-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.04]"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#0F172A] to-[#050811]" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#050811] via-[#050811]/35 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 flex flex-col gap-0.5">
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#FBBF24]">
                Real Madrid • #7
              </span>
              <span className="font-display text-lg sm:text-2xl font-black italic uppercase tracking-tight text-white">
                C. Ronaldo
              </span>
            </div>
          </button>

          {/* Messi Card */}
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              onSelectSuperstar('messi');
            }}
            className={`group relative h-full w-full rounded-xl overflow-hidden text-left border transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24] ${
              selection.featuredSuperstar === 'messi'
                ? 'border-[#FBBF24]/80 shadow-[0_20px_50px_rgba(245,158,11,0.2)]'
                : 'border-white/15 hover:border-white/40'
            }`}
          >
            {!imgErr.messi ? (
              <img
                src={STITCH_IMAGES.messiHero}
                alt="Lionel Messi — FC Barcelona #10"
                onError={() => setImgErr((p) => ({ ...p, messi: true }))}
                className="w-full h-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.04]"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#0F172A] to-[#050811]" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#050811] via-[#050811]/35 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 flex flex-col gap-0.5">
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#FBBF24]">
                FC Barcelona • #10
              </span>
              <span className="font-display text-lg sm:text-2xl font-black italic uppercase tracking-tight text-white">
                L. Messi
              </span>
            </div>
          </button>
        </section>
      </div>

      {/* Subtle Secondary Quick-Access Bar (Preserves Every Existing Screen) */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-4">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'TEAM_SELECTION', label: 'Clubs & Kits', icon: 'shield' },
              { id: 'PLAYER_SELECTION', label: 'Squad', icon: 'groups' },
              { id: 'STADIUM_SELECTION', label: 'Stadiums', icon: 'stadium' },
              { id: 'SETTINGS', label: 'Settings', icon: 'tune' },
            ] as { id: ScreenId; label: string; icon: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                soundFx.playClick();
                onNavigate(item.id);
              }}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-lg bg-[#0A101E]/75 hover:bg-[#11192E] border border-white/10 hover:border-white/30 text-[#CBD5E1] hover:text-white font-label text-xs uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-base text-[#FBBF24]" aria-hidden="true">
                {item.icon}
              </span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            setShowAboutCreator(true);
          }}
          className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-lg text-[#94A3B8] hover:text-[#FBBF24] font-label text-xs uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-base" aria-hidden="true">
            person
          </span>
          <span>About Ibrahim Klasra</span>
        </button>
      </div>

      {/* PWA App Install Guide Modal */}
      {showInstallGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Install IK FC 27"
          onClick={() => setShowInstallGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-white/20 bg-[#0A101E] p-6 shadow-2xl flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-2xl font-black italic uppercase text-white">
                  {isInstalled ? 'IK FC 27 Installed' : 'Install IK FC 27'}
                </h3>
                <p className="mt-1 font-body text-xs text-[#94A3B8]">
                  Launch in full-screen landscape straight from your home screen.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowInstallGuide(false)}
                aria-label="Close install instructions"
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-white cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            {isInstalled ? (
              <p className="font-body text-sm text-emerald-300">
                IK FC 27 is already installed on this device. Visit the Updates screen anytime to download and verify the offline game pack.
              </p>
            ) : isIOS ? (
              <ol className="list-decimal pl-5 space-y-2 font-body text-sm text-[#CBD5E1]">
                <li>Tap the <strong>Share</strong> button in Safari.</li>
                <li>Scroll down and choose <strong>Add to Home Screen</strong>.</li>
                <li>Tap <strong>Add</strong> to install the <strong>IK FC 27</strong> app icon.</li>
              </ol>
            ) : (
              <ol className="list-decimal pl-5 space-y-2 font-body text-sm text-[#CBD5E1]">
                <li>Open your browser menu (three dots in Chrome or Edge).</li>
                <li>Select <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
                <li>Confirm to launch <strong>IK FC 27</strong> in standalone landscape mode.</li>
              </ol>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowInstallGuide(false);
                  onNavigate('UPDATES');
                }}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-white/20 text-white hover:border-[#FBBF24] font-label text-xs font-bold uppercase cursor-pointer"
              >
                Offline Pack
              </button>
              <button
                type="button"
                onClick={() => setShowInstallGuide(false)}
                className="min-h-[44px] px-5 py-2 rounded-lg bg-[#FBBF24] text-[#050811] font-display text-xs font-black italic uppercase cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      <AboutCreatorModal open={showAboutCreator} onClose={() => setShowAboutCreator(false)} />
    </main>
  );
};
