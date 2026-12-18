import React from 'react';

interface LandscapeGuardOverlayProps {
  visible: boolean;
  onRetryLock: () => Promise<boolean>;
}

export const LandscapeGuardOverlay: React.FC<LandscapeGuardOverlayProps> = ({
  visible,
  onRetryLock,
}) => {
  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="landscape-required-heading"
      className="fixed inset-0 z-[100] bg-[#080E1D] text-dark-on-surface flex flex-col items-center justify-center gap-6 px-6 py-8 text-center select-none"
    >
      <div className="relative w-24 h-24 rounded-2xl bg-dark-surface-container border-2 border-electric-blue flex items-center justify-center shadow-[0_0_40px_rgba(0,163,255,0.28)]">
        <span
          className="material-symbols-outlined text-5xl text-electric-blue animate-[pulse_1.8s_ease-in-out_infinite]"
          aria-hidden="true"
        >
          screen_rotation
        </span>
      </div>

      <div className="max-w-sm flex flex-col gap-2">
        <span className="font-label text-xs uppercase tracking-[0.22em] text-electric-blue">
          IK FC 2026 • Horizontal Pitch View
        </span>
        <h2
          id="landscape-required-heading"
          className="font-display text-2xl sm:text-3xl uppercase italic tracking-tight text-dark-on-surface"
        >
          PLEASE ROTATE YOUR PHONE TO LANDSCAPE MODE
        </h2>
        <p className="font-body text-sm text-dark-on-surface-variant">
          This 3D broadcast football game is built exclusively for full-screen horizontal landscape play with two-thumb controls.
        </p>
      </div>

      <button
        type="button"
        onClick={() => {
          void onRetryLock();
        }}
        className="inline-flex items-center gap-2 px-6 py-3 rounded bg-electric-blue text-dark-on-primary-container font-headline text-sm uppercase tracking-wider hover:brightness-110 active:scale-95 transition-transform cursor-pointer shadow-lg"
      >
        <span className="material-symbols-outlined text-xl" aria-hidden="true">
          fullscreen
        </span>
        <span>Switch to Landscape Mode</span>
      </button>
    </div>
  );
};
