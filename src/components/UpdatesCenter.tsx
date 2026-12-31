import React from 'react';
import { OfflinePackState, UpdateCheckState } from '../hooks/usePWAInstall';
import { formatBytes, StorageEstimateInfo } from '../utils/offlineAssets';
import { soundFx } from '../utils/soundFx';

export const APP_CURRENT_VERSION = '1.0.0';

interface UpdatesCenterProps {
  isOnline: boolean;
  isInstalled: boolean;
  updateState: UpdateCheckState;
  updateProgress: number;
  updateMessage: string;
  offlineState: OfflinePackState;
  downloadProgress: number;
  completedFiles: number;
  totalFiles: number;
  downloadedBytes: number;
  currentFileLabel: string;
  storageInsufficient: boolean;
  storageInfo: StorageEstimateInfo | null;
  estimatedPackBytes: number;
  onCheckUpdates: () => void;
  onApplyUpdate: () => void;
  onDownloadOfflineGame: () => void;
  onBack: () => void;
}

export const UpdatesCenter: React.FC<UpdatesCenterProps> = ({
  isOnline,
  isInstalled,
  updateState,
  updateProgress,
  updateMessage,
  offlineState,
  downloadProgress,
  completedFiles,
  totalFiles,
  downloadedBytes,
  currentFileLabel,
  storageInsufficient,
  storageInfo,
  estimatedPackBytes,
  onCheckUpdates,
  onApplyUpdate,
  onDownloadOfflineGame,
  onBack,
}) => {
  const latestVersionLabel =
    updateState === 'available'
      ? 'Update Ready'
      : updateState === 'checking'
      ? 'Checking...'
      : updateState === 'offline'
      ? 'Offline Mode'
      : APP_CURRENT_VERSION;

  const isBusyUpdating =
    updateState === 'checking' || updateState === 'downloading' || updateState === 'ready_to_reload';

  return (
    <main className="relative z-10 w-full max-w-6xl mx-auto flex-1 px-4 sm:px-8 py-6 sm:py-8 flex flex-col gap-6 scroll-surface">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2 text-[#FBBF24] font-label text-xs font-bold uppercase tracking-[0.26em]">
            <span>IK FC 27</span>
            <span className="text-white/30">•</span>
            <span className="text-[#CBD5E1]">Updates &amp; Offline Storage</span>
          </div>
          <h2 className="font-display text-3xl sm:text-5xl font-black italic uppercase tracking-tight text-white">
            Updates Center
          </h2>
          <p className="font-body text-sm text-[#94A3B8] max-w-xl">
            Check for new IK FC 27 builds and verify local offline game files. Your saved settings, teams, and Career Mode progress stay safe during every update.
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

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Game Updates Panel */}
        <section className="rounded-xl border border-white/15 bg-[#0A101E]/95 p-6 flex flex-col gap-5 shadow-[0_18px_45px_rgba(0,0,0,0.55)]">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-3xl text-[#FBBF24]" aria-hidden="true">
                system_update
              </span>
              <div>
                <h3 className="font-display text-2xl font-black italic uppercase text-white">
                  Software Updates
                </h3>
                <p className="font-body text-xs text-[#94A3B8]">
                  Powered by Service Worker cache verification
                </p>
              </div>
            </div>
            <span
              className={`font-label text-[11px] font-bold uppercase tracking-wider ${
                updateState === 'available'
                  ? 'text-[#FBBF24]'
                  : updateState === 'up_to_date'
                  ? 'text-emerald-400'
                  : !isOnline
                  ? 'text-amber-300'
                  : 'text-[#94A3B8]'
              }`}
            >
              {!isOnline ? 'Offline' : isInstalled ? 'Installed App' : 'Web / PWA'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4 py-4 border-y border-white/10">
            <div>
              <div className="font-label text-[11px] uppercase tracking-wider text-[#94A3B8]">
                Current Version
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
                {APP_CURRENT_VERSION}
              </div>
            </div>
            <div>
              <div className="font-label text-[11px] uppercase tracking-wider text-[#94A3B8]">
                Latest Version
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#FBBF24] tabular-nums">
                {latestVersionLabel}
              </div>
            </div>
          </div>

          {/* Progress Bar */}
          {(isBusyUpdating || updateState === 'up_to_date' || updateState === 'available') && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs font-mono text-[#CBD5E1]">
                <span>{updateMessage || 'Ready'}</span>
                <span>{updateProgress}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    updateState === 'up_to_date'
                      ? 'bg-emerald-400'
                      : updateState === 'available'
                      ? 'bg-[#FBBF24]'
                      : 'bg-white'
                  }`}
                  style={{ width: `${Math.max(0, Math.min(100, updateProgress))}%` }}
                />
              </div>
            </div>
          )}

          {updateMessage && updateState !== 'idle' && !isBusyUpdating && updateState !== 'up_to_date' && updateState !== 'available' && (
            <div className="rounded-lg border border-white/10 bg-[#050811]/70 px-4 py-3 text-sm text-[#CBD5E1]">
              {updateMessage}
            </div>
          )}

          <div className="mt-auto flex flex-col gap-3">
            {updateState === 'available' ? (
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  onApplyUpdate();
                }}
                className="w-full min-h-[48px] px-5 py-3 rounded-lg bg-gradient-to-r from-[#FBBF24] to-[#F59E0B] text-[#050811] font-display text-sm font-black italic uppercase tracking-wider hover:brightness-105 cursor-pointer transition-all"
              >
                Install Update Now
              </button>
            ) : (
              <button
                type="button"
                disabled={isBusyUpdating}
                onClick={() => {
                  soundFx.playClick();
                  onCheckUpdates();
                }}
                className="w-full min-h-[48px] px-5 py-3 rounded-lg bg-white hover:bg-[#E2E8F0] disabled:opacity-60 text-[#050811] font-display text-sm font-black italic uppercase tracking-wider cursor-pointer transition-colors"
              >
                {updateState === 'checking'
                  ? 'Checking for Updates...'
                  : updateState === 'downloading'
                  ? `Downloading Update (${updateProgress}%)`
                  : 'Check for Updates'}
              </button>
            )}

            <p className="font-body text-xs text-[#94A3B8]">
              Safe update guarantee: updating IK FC 27 preserves all Career Mode seasons, custom lineups, and audio/graphics settings.
            </p>
          </div>
        </section>

        {/* Offline Game Pack Verification Panel (Separate from INSTALL APP) */}
        <section className="rounded-xl border border-white/15 bg-[#0A101E]/95 p-6 flex flex-col gap-5 shadow-[0_18px_45px_rgba(0,0,0,0.55)]">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <span
                className={`material-symbols-outlined text-3xl ${
                  offlineState === 'ready' ? 'text-emerald-400' : 'text-[#CBD5E1]'
                }`}
                aria-hidden="true"
              >
                {offlineState === 'ready' ? 'offline_pin' : 'cloud_download'}
              </span>
              <div>
                <h3 className="font-display text-2xl font-black italic uppercase text-white">
                  Offline Game Pack
                </h3>
                <p className="font-body text-xs text-[#94A3B8]">
                  Store 3D players, stadium visuals, audio engine &amp; scripts locally
                </p>
              </div>
            </div>
            <span
              className={`font-label text-[11px] font-bold uppercase tracking-wider ${
                offlineState === 'ready'
                  ? 'text-emerald-400'
                  : offlineState === 'error'
                  ? 'text-rose-400'
                  : 'text-[#94A3B8]'
              }`}
            >
              {offlineState === 'ready'
                ? 'Verified'
                : offlineState === 'downloading'
                ? 'Saving...'
                : offlineState === 'error'
                ? 'Incomplete'
                : 'Ready to Save'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4 py-4 border-y border-white/10">
            <div>
              <div className="font-label text-[11px] uppercase tracking-wider text-[#94A3B8]">
                Local Files Verified
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
                {totalFiles > 0 ? `${completedFiles}/${totalFiles}` : '—'}
              </div>
            </div>
            <div>
              <div className="font-label text-[11px] uppercase tracking-wider text-[#94A3B8]">
                Downloaded Size
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#CBD5E1] tabular-nums">
                {downloadedBytes > 0 ? formatBytes(downloadedBytes) : `~${formatBytes(estimatedPackBytes)}`}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs font-mono text-[#CBD5E1]">
              <span className="truncate pr-3">
                {offlineState === 'ready'
                  ? 'Your IK FC 27 game is downloaded successfully. You can now play offline.'
                  : currentFileLabel || 'Tap below to download & verify essential assets.'}
              </span>
              <span className="shrink-0">{downloadProgress}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  offlineState === 'ready'
                    ? 'bg-emerald-400'
                    : offlineState === 'error'
                    ? 'bg-rose-400'
                    : 'bg-[#FBBF24]'
                }`}
                style={{ width: `${Math.max(0, Math.min(100, downloadProgress))}%` }}
              />
            </div>
          </div>

          {storageInsufficient && (
            <div className="rounded-lg border border-rose-400/50 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
              Your device is low on available browser storage. Free up space and retry the download.
            </div>
          )}

          <div className="mt-auto flex flex-col gap-3">
            <button
              type="button"
              disabled={offlineState === 'downloading'}
              onClick={() => {
                soundFx.playClick();
                onDownloadOfflineGame();
              }}
              className={`w-full min-h-[48px] px-5 py-3 rounded-lg font-display text-sm font-black italic uppercase tracking-wider cursor-pointer transition-colors disabled:opacity-60 ${
                offlineState === 'ready'
                  ? 'bg-emerald-500/20 border border-emerald-400/60 text-emerald-300 hover:bg-emerald-500/30'
                  : 'bg-[#1E293B] hover:bg-[#334155] border border-white/25 text-white'
              }`}
            >
              {offlineState === 'downloading'
                ? `Downloading Assets (${downloadProgress}%)`
                : offlineState === 'ready'
                ? 'Re-Verify Offline Assets'
                : offlineState === 'error'
                ? 'Resume Offline Download'
                : 'Download Game for Offline Play'}
            </button>

            {storageInfo && storageInfo.quotaBytes > 0 && (
              <p className="font-mono text-[11px] text-[#94A3B8]">
                Browser Storage Free: {formatBytes(storageInfo.availableBytes)} / {formatBytes(storageInfo.quotaBytes)}
              </p>
            )}
          </div>
        </section>
      </div>
    </main>
  );
};
