import React, { useState } from 'react';
import { OfflinePackState } from '../hooks/usePWAInstall';
import { formatBytes } from '../utils/offlineAssets';
import { IKFC27Logo } from './IKFC27Logo';
import { soundFx } from '../utils/soundFx';

export const PLAYER_NAME_STORAGE_KEY = 'ikfc27_player_name_v1';
export const ONBOARDING_COMPLETE_STORAGE_KEY = 'ikfc27_onboarding_done_v1';

export function getSavedPlayerName(): string {
  try {
    return (localStorage.getItem(PLAYER_NAME_STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function savePlayerName(name: string): string {
  const clean = name.trim().replace(/\s+/g, ' ').slice(0, 28);
  try {
    if (clean) localStorage.setItem(PLAYER_NAME_STORAGE_KEY, clean);
  } catch {
    // Ignore storage errors
  }
  return clean;
}

export function isOnboardingDone(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_COMPLETE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markOnboardingDone(): void {
  try {
    localStorage.setItem(ONBOARDING_COMPLETE_STORAGE_KEY, '1');
  } catch {
    // Ignore
  }
}

type OnboardingStep = 'welcome' | 'register' | 'installing' | 'complete';

interface FirstLaunchFlowProps {
  playerName: string;
  offlineState: OfflinePackState;
  downloadProgress: number;
  completedFiles: number;
  totalFiles: number;
  downloadedBytes: number;
  currentFileLabel: string;
  storageInsufficient: boolean;
  canPromptInstall: boolean;
  isIOS: boolean;
  onSaveName: (name: string) => void;
  onStartInstallAndDownload: () => Promise<void>;
  onFinish: () => void;
}

export const FirstLaunchFlow: React.FC<FirstLaunchFlowProps> = ({
  playerName,
  offlineState,
  downloadProgress,
  completedFiles,
  totalFiles,
  downloadedBytes,
  currentFileLabel,
  storageInsufficient,
  isIOS,
  onSaveName,
  onStartInstallAndDownload,
  onFinish,
}) => {
  const [step, setStep] = useState<OnboardingStep>(() => {
    if (playerName && offlineState === 'ready') return 'complete';
    if (playerName) return 'installing';
    return 'welcome';
  });
  const [nameInput, setNameInput] = useState(playerName);
  const [nameError, setNameError] = useState<string | null>(null);

  const effectiveName = (playerName || nameInput).trim().toUpperCase() || 'CHAMPION';

  const handleContinueFromName = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameInput.trim().replace(/\s+/g, ' ');
    if (cleaned.length < 2) {
      setNameError('Please enter at least 2 characters for your name.');
      return;
    }
    setNameError(null);
    soundFx.playClick();
    onSaveName(cleaned);
    setStep('installing');
    await onStartInstallAndDownload();
    setStep('complete');
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-[#040710]/96 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to IK FC 27"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#FBBF24]/35 bg-gradient-to-b from-[#0E1629] to-[#060A14] p-6 sm:p-8 shadow-[0_24px_80px_rgba(0,0,0,0.85)] flex flex-col gap-5 text-center">
        <div className="flex justify-center">
          <IKFC27Logo size="md" />
        </div>

        {step === 'welcome' && (
          <>
            <div className="flex flex-col gap-2">
              <h2 className="font-display text-2xl sm:text-3xl font-black italic uppercase tracking-tight text-white">
                WELCOME TO IK FC 27!
              </h2>
              <p className="font-body text-sm text-[#CBD5E1]">
                Welcome to the ultimate football experience!
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                setStep('register');
              }}
              className="w-full min-h-[54px] px-6 py-3.5 rounded-xl bg-gradient-to-r from-[#F59E0B] via-[#FDE68A] to-white text-[#050811] font-display text-lg font-black italic uppercase tracking-wide shadow-lg hover:scale-[1.01] active:scale-[0.99] transition-transform cursor-pointer"
            >
              INSTALL GAME
            </button>
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                setStep('register');
              }}
              className="text-xs font-label uppercase tracking-wider text-[#94A3B8] hover:text-white cursor-pointer"
            >
              Continue to Name Registration
            </button>
          </>
        )}

        {step === 'register' && (
          <form onSubmit={(e) => void handleContinueFromName(e)} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <h2 className="font-display text-2xl font-black italic uppercase tracking-tight text-white">
                WHAT SHOULD WE CALL YOU?
              </h2>
              <p className="font-body text-xs sm:text-sm text-[#CBD5E1]">
                Enter your name to personalize your football experience.
              </p>
            </div>
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Enter your name"
              maxLength={28}
              autoFocus
              className="w-full min-h-[48px] rounded-xl border border-white/20 bg-[#040710] px-4 py-3 text-center text-base font-semibold text-white placeholder:text-white/35 focus:border-[#FBBF24] focus:outline-none"
            />
            {nameError && <p className="text-xs text-rose-400">{nameError}</p>}
            <button
              type="submit"
              className="w-full min-h-[52px] px-6 py-3 rounded-xl bg-gradient-to-r from-[#F59E0B] via-[#FDE68A] to-white text-[#050811] font-display text-lg font-black italic uppercase tracking-wide cursor-pointer"
            >
              CONTINUE
            </button>
          </form>
        )}

        {step === 'installing' && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <p className="font-label text-xs font-bold uppercase tracking-[0.22em] text-[#FBBF24]">
                WELCOME, MR. {effectiveName}!
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-black italic uppercase text-white">
                YOUR FOOTBALL JOURNEY STARTS HERE.
              </h2>
            </div>

            <div className="flex flex-col gap-2 text-left bg-[#040710]/80 rounded-xl border border-white/10 p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-label uppercase text-[#CBD5E1] truncate pr-2">
                  {currentFileLabel || 'Downloading complete offline game pack...'}
                </span>
                <span className="font-mono font-bold text-[#FBBF24] tabular-nums shrink-0">
                  {downloadProgress}%
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#F59E0B] via-[#FDE68A] to-white transition-[width] duration-300"
                  style={{ width: `${Math.max(3, downloadProgress)}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono text-[#94A3B8]">
                <span>
                  {completedFiles}/{totalFiles || '—'} files verified
                </span>
                <span>{formatBytes(downloadedBytes)}</span>
              </div>
              {storageInsufficient && (
                <p className="text-xs text-rose-400 mt-1">
                  Not enough storage space on this device. Free up space and retry.
                </p>
              )}
              {isIOS && (
                <p className="text-[11px] text-[#94A3B8] mt-1">
                  iPhone/iPad tip: After setup, tap Share → Add to Home Screen for full-screen app mode.
                </p>
              )}
            </div>

            <div className="flex items-center justify-center gap-3">
              {offlineState !== 'downloading' && (
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    onStartInstallAndDownload().then(() => setStep('complete'));
                  }}
                  className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#FBBF24] text-[#050811] font-display text-sm font-black italic uppercase cursor-pointer"
                >
                  {offlineState === 'ready' ? 'CONTINUE' : 'RESUME INSTALLATION'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  onFinish();
                }}
                className="min-h-[46px] px-4 py-2.5 rounded-xl border border-white/20 text-[#CBD5E1] hover:text-white font-label text-xs uppercase cursor-pointer"
              >
                Play Now
              </button>
            </div>
          </div>
        )}

        {step === 'complete' && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <p className="font-label text-xs font-bold uppercase tracking-[0.22em] text-[#FBBF24]">
                CONGRATULATIONS, {effectiveName}!
              </p>
              <h2 className="font-display text-2xl font-black italic uppercase text-white">
                {offlineState === 'ready'
                  ? 'IK FC 27 IS READY TO PLAY OFFLINE!'
                  : `WELCOME, MR. ${effectiveName}!`}
              </h2>
              <p className="font-body text-sm text-[#CBD5E1]">
                {offlineState === 'ready'
                  ? 'You can now enjoy your football experience without an internet connection.'
                  : 'Your profile is saved! Tap INSTALL APP anytime on the main menu to finish downloading all offline files.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onFinish();
              }}
              className="w-full min-h-[54px] px-6 py-3.5 rounded-xl bg-gradient-to-r from-[#F59E0B] via-[#FDE68A] to-white text-[#050811] font-display text-lg font-black italic uppercase tracking-wide shadow-lg hover:scale-[1.01] active:scale-[0.99] transition-transform cursor-pointer"
            >
              PLAY NOW
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
