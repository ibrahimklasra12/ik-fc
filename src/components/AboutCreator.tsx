import React from 'react';
import { X } from 'lucide-react';

const OWNER_PHOTO_URL = `${import.meta.env.BASE_URL}assets/aistudio/IMG_E5344_fbdc751b.JPG`;

interface AboutCreatorContentProps {
  compact?: boolean;
}

const IDENTITY_ITEMS = [
  { label: 'Official Name', value: 'IKFC 2027' },
  { label: 'Owner', value: 'Ibrahim Klasra' },
  { label: 'Founder', value: 'Ibrahim Klasra' },
  { label: 'Created & Developed By', value: 'Ibrahim Klasra' },
  { label: 'Official Launch', value: '1 January 2027' },
  { label: 'Version', value: '1.0' },
];

export const AboutCreatorSection: React.FC<AboutCreatorContentProps> = ({ compact = false }) => {
  return (
    <section
      aria-label="About the Creator"
      className={`w-full rounded-xl bg-gradient-to-br from-[#0b1222] via-[#0e1628] to-[#090e1a] border border-amber-300/35 shadow-xl overflow-hidden ${
        compact ? 'p-4 sm:p-5' : 'p-5 sm:p-6'
      }`}
    >
      <div className="flex flex-col sm:flex-row items-center gap-5 sm:gap-6">
        {/* Owner Portrait Frame — cleanly centered & cropped on face/shoulders */}
        <div className="relative shrink-0">
          <div
            className={`relative rounded-xl overflow-hidden border-2 border-amber-300/70 shadow-[0_0_28px_rgba(251,191,36,0.22)] bg-[#080d18] ${
              compact ? 'w-32 h-36 sm:w-36 sm:h-40' : 'w-36 h-44 sm:w-44 sm:h-52'
            }`}
          >
            <img
              src={OWNER_PHOTO_URL}
              alt="Ibrahim Klasra, Owner and Creator of IKFC 2027"
              className="w-full h-full object-cover object-top scale-[1.12] origin-top"
            />
          </div>
          <div
            className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-3 py-0.5 bg-gradient-to-r from-amber-300 to-yellow-400 text-[#090d16] rounded text-[10px] font-display font-extrabold tracking-[0.2em] uppercase whitespace-nowrap shadow"
          >
            V1.0
          </div>
        </div>

        {/* Owner Identity Details */}
        <div className="flex-1 min-w-0 flex flex-col gap-3 text-center sm:text-left">
          <div>
            <p className="font-label text-[11px] font-bold tracking-[0.28em] uppercase text-amber-300">
              ABOUT THE CREATOR
            </p>
            <p className="mt-1 font-label text-xs font-semibold tracking-[0.22em] uppercase text-metallic-silver">
              OWNER OF IKFC 2027
            </p>
            <h3 className="mt-0.5 font-display text-2xl sm:text-3xl font-extrabold italic uppercase tracking-tight text-white">
              IBRAHIM KLASRA
            </h3>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 border-t border-white/10">
            {IDENTITY_ITEMS.map((item) => (
              <div
                key={item.label}
                className="rounded-md bg-black/30 border border-white/10 px-2.5 py-2 flex flex-col gap-0.5"
              >
                <span className="font-label text-[9px] font-semibold uppercase tracking-[0.16em] text-amber-200/80">
                  {item.label}
                </span>
                <span className="font-title text-xs font-bold text-white truncate">
                  {item.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

interface AboutCreatorModalProps {
  open: boolean;
  onClose: () => void;
}

export const AboutCreatorModal: React.FC<AboutCreatorModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="About the Creator"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-2xl rounded-xl bg-[#0a0f1e] border border-amber-300/45 shadow-[0_24px_70px_rgba(0,0,0,0.85)] overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <span className="font-display text-xs sm:text-sm font-bold tracking-[0.24em] uppercase text-amber-300">
            ABOUT THE CREATOR
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close About the Creator"
            className="p-1 text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5">
          <AboutCreatorSection compact />
        </div>
      </div>
    </div>
  );
};
