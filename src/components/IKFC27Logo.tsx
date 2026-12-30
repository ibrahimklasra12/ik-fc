import React from 'react';

interface IKFC27LogoProps {
  size?: 'sm' | 'md' | 'lg' | 'hero';
  showTagline?: boolean;
  className?: string;
}

/**
 * Original IKFC 27 monogram emblem + futuristic sporty metallic wordmark.
 * Transparent background, crisp white + brushed silver + subtle gold accents.
 */
export const IKFC27Logo: React.FC<IKFC27LogoProps> = ({
  size = 'md',
  showTagline = false,
  className = '',
}) => {
  const iconDims =
    size === 'hero'
      ? 'w-20 h-20 sm:w-24 sm:h-24'
      : size === 'lg'
      ? 'w-14 h-14 sm:w-16 sm:h-16'
      : size === 'sm'
      ? 'w-9 h-9'
      : 'w-11 h-11';

  const wordmarkClass =
    size === 'hero'
      ? 'text-[clamp(2.5rem,7.2vw,4.75rem)] leading-[0.88]'
      : size === 'lg'
      ? 'text-3xl sm:text-5xl leading-[0.9]'
      : size === 'sm'
      ? 'text-lg sm:text-xl leading-none'
      : 'text-2xl sm:text-3xl leading-none';

  const numeralClass =
    size === 'hero'
      ? 'text-[clamp(2.5rem,7.2vw,4.75rem)] leading-[0.88]'
      : size === 'lg'
      ? 'text-3xl sm:text-5xl leading-[0.9]'
      : size === 'sm'
      ? 'text-lg sm:text-xl leading-none'
      : 'text-2xl sm:text-3xl leading-none';

  return (
    <div className={`inline-flex items-center gap-3 sm:gap-4 select-none ${className}`}>
      {/* Original Geometric IKFC Monogram Crest (Transparent Background) */}
      <svg
        viewBox="0 0 80 80"
        className={`${iconDims} shrink-0 drop-shadow-[0_6px_22px_rgba(255,255,255,0.16)]`}
        role="img"
        aria-label="IKFC 27 emblem"
      >
        <defs>
          <linearGradient id="ikfcSilverFrame" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="48%" stopColor="#CBD5E1" />
            <stop offset="100%" stopColor="#64748B" />
          </linearGradient>
          <linearGradient id="ikfcGoldEdge" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FDE68A" />
            <stop offset="55%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#B45309" />
          </linearGradient>
          <linearGradient id="ikfcDarkCore" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#0F172A" />
            <stop offset="100%" stopColor="#020617" />
          </linearGradient>
        </defs>

        {/* Sharp faceted championship diamond-shield */}
        <polygon
          points="40,4 74,20 66,58 40,76 14,58 6,20"
          fill="url(#ikfcDarkCore)"
          stroke="url(#ikfcSilverFrame)"
          strokeWidth="3.5"
          strokeLinejoin="miter"
        />
        {/* Subtle inner gold power bevel */}
        <polygon
          points="40,10 67,23 60,54 40,69 20,54 13,23"
          fill="none"
          stroke="url(#ikfcGoldEdge)"
          strokeWidth="1.6"
          strokeOpacity="0.9"
        />
        {/* Bold slanted geometric "IK" monogram */}
        <g transform="skewX(-8) translate(6, 0)">
          {/* Vertical I bar */}
          <rect x="21" y="22" width="7" height="36" fill="#FFFFFF" />
          {/* K vertical spine */}
          <rect x="33" y="22" width="7" height="36" fill="url(#ikfcSilverFrame)" />
          {/* K upper dynamic slash */}
          <polygon points="40,39 54,22 63,22 47,40" fill="#FFFFFF" />
          {/* K lower gold-tipped striker slash */}
          <polygon points="40,40 47,39 63,58 54,58" fill="url(#ikfcGoldEdge)" />
        </g>
        {/* Top crown apex tick */}
        <polygon points="40,13 44,19 36,19" fill="#FDE68A" />
      </svg>

      {/* Bold Futuristic Wordmark: IKFC 27 */}
      <div className="flex flex-col">
        <div className="flex items-baseline gap-1.5 sm:gap-2.5 italic font-display font-black uppercase tracking-[-0.04em]">
          <span
            className={`${wordmarkClass} text-transparent bg-clip-text bg-gradient-to-b from-white via-[#E2E8F0] to-[#94A3B8] drop-shadow-[0_4px_16px_rgba(255,255,255,0.18)]`}
          >
            IKFC
          </span>
          <span
            className={`${numeralClass} text-transparent bg-clip-text bg-gradient-to-b from-[#FEF3C7] via-[#FBBF24] to-[#B45309] drop-shadow-[0_4px_18px_rgba(245,158,11,0.32)]`}
          >
            27
          </span>
        </div>
        {showTagline && (
          <div className="mt-1 flex items-center gap-2">
            <span className="h-[2px] w-7 sm:w-10 bg-gradient-to-r from-[#F59E0B] to-transparent" aria-hidden="true" />
            <span className="font-label text-[10px] sm:text-xs font-bold uppercase tracking-[0.28em] text-[#CBD5E1]">
              Created by Ibrahim Klasra
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
