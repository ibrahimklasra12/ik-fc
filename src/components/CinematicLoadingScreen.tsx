import React, { useEffect, useState } from 'react';
import { IKFC27Logo } from './IKFC27Logo';

const BASE = typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL ? import.meta.env.BASE_URL : '/ik-fc/';

const LOADING_SLIDES = [
  `${BASE}images/stadium-bg.jpg`,
  `${BASE}images/ronaldo-hero.jpg`,
  `${BASE}images/messi-hero.jpg`,
  `${BASE}assets/aistudio/ronaldo_4552d9b8.jpg`,
  `${BASE}assets/aistudio/L3_DCXNDjCL_QRBr7_3xgLCKWnD6QjwKUIuND8-EcfBP_nIIQngytAFRZf9B_spomui6f6ytmkSPHkTVvfh24yCN_7S0Ha01Xd59keAjDZ1749qVc-N3IdzvITvOpFOtHzQlQyOD9E4yYd6yh1oRuAhX_GgB3rTZ5KgWS0QiMqaJ4cP7nqR74-N3tZniOaQQ_d1389d04.jpg`,
];

const MOTIVATIONAL_QUOTES: { text: string; author: string }[] = [
  {
    text: 'Success is no accident. It is hard work, perseverance, learning, studying, sacrifice and most of all, love of what you are doing.',
    author: 'Pelé',
  },
  {
    text: 'Success is not final, failure is not fatal: it is the courage to continue that counts.',
    author: 'Winston Churchill',
  },
  {
    text: 'Great things are done by a series of small things brought together.',
    author: 'Vincent van Gogh',
  },
  {
    text: 'It is the possibility of having a dream come true that makes life interesting.',
    author: 'Paulo Coelho',
  },
  {
    text: 'The secret of getting ahead is getting started.',
    author: 'Mark Twain',
  },
  {
    text: 'Hard work beats talent when talent does not work hard.',
    author: 'Tim Notke',
  },
];

const STAGE_MESSAGES = [
  'LOADING STADIUM...',
  'PREPARING PLAYERS...',
  'LOADING MATCH ENVIRONMENT...',
  'PREPARING FOOTBALL...',
  'FINALIZING GAME...',
];

interface CinematicLoadingScreenProps {
  /** Real progress from 0 to 100 driven by actual loading state */
  progressPct: number;
  /** Optional explicit stage label overriding default progress-based stage */
  statusLabel?: string;
  /** Optional subtitle below title */
  subtitle?: string;
}

export const CinematicLoadingScreen: React.FC<CinematicLoadingScreenProps> = ({
  progressPct,
  statusLabel,
  subtitle = 'IBRAHIM KLASRA FOOTBALL CLUB',
}) => {
  const [slideIdx, setSlideIdx] = useState(0);
  const [quoteIdx, setQuoteIdx] = useState(() => Math.floor(Math.random() * MOTIVATIONAL_QUOTES.length));
  const [failedSlides, setFailedSlides] = useState<Record<number, boolean>>({});

  useEffect(() => {
    const slideTimer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % LOADING_SLIDES.length);
    }, 3800);
    const quoteTimer = window.setInterval(() => {
      setQuoteIdx((prev) => (prev + 1) % MOTIVATIONAL_QUOTES.length);
    }, 5200);
    return () => {
      window.clearInterval(slideTimer);
      window.clearInterval(quoteTimer);
    };
  }, []);

  const clampedPct = Math.max(0, Math.min(100, Math.round(progressPct)));
  const stageIdx = Math.min(STAGE_MESSAGES.length - 1, Math.floor((clampedPct / 100) * STAGE_MESSAGES.length));
  const activeStatus = statusLabel || STAGE_MESSAGES[stageIdx];
  const quote = MOTIVATIONAL_QUOTES[quoteIdx];

  return (
    <div
      className="fixed inset-0 z-[70] bg-[#040710] text-white overflow-hidden flex flex-col justify-between select-none"
      role="status"
      aria-live="polite"
      aria-label="Loading IK FC 27"
    >
      {/* Rotating GTA-style local football photography backdrop with smooth crossfades */}
      <div className="absolute inset-0">
        {LOADING_SLIDES.map((src, idx) =>
          failedSlides[idx] ? null : (
            <img
              key={src}
              src={src}
              alt=""
              aria-hidden="true"
              onError={() => setFailedSlides((p) => ({ ...p, [idx]: true }))}
              className={`absolute inset-0 w-full h-full object-cover object-top transition-all duration-[1400ms] ease-out ${
                idx === slideIdx ? 'opacity-100 scale-105' : 'opacity-0 scale-100'
              }`}
            />
          )
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#040710] via-[#040710]/55 to-[#040710]/70" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#040710]/85 via-transparent to-[#040710]/55" />
      </div>

      {/* Top Brand Header */}
      <header className="relative z-10 px-6 sm:px-10 pt-7 sm:pt-9 flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <IKFC27Logo size="md" />
          <span className="font-label text-[11px] sm:text-xs font-bold uppercase tracking-[0.28em] text-[#FBBF24]">
            {subtitle}
          </span>
        </div>
        <div className="hidden sm:flex items-center gap-2 text-right font-mono text-xs uppercase tracking-widest text-white/75">
          <span>Matchday Edition</span>
          <span className="text-[#FBBF24]">•</span>
          <span>v1.0</span>
        </div>
      </header>

      {/* Bottom Motivational Quote & Real Progress Bar */}
      <footer className="relative z-10 px-6 sm:px-10 pb-8 sm:pb-10 flex flex-col gap-5 max-w-4xl w-full">
        <blockquote className="border-l-2 border-[#FBBF24] pl-4 sm:pl-5 transition-opacity duration-500">
          <p className="font-body text-sm sm:text-lg text-white/95 leading-relaxed max-w-2xl drop-shadow">
            “{quote.text}”
          </p>
          <footer className="mt-1.5 font-label text-xs uppercase tracking-[0.22em] text-[#FBBF24]">
            — {quote.author}
          </footer>
        </blockquote>

        <div className="w-full max-w-xl flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <span className="font-display text-xs sm:text-sm font-black italic uppercase tracking-[0.18em] text-white">
              {activeStatus}
            </span>
            <span className="font-mono text-xs sm:text-sm font-bold text-[#FBBF24] tabular-nums">
              {clampedPct}%
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-white/15 overflow-hidden border border-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#F59E0B] via-[#FDE68A] to-white transition-[width] duration-300 ease-out"
              style={{ width: `${clampedPct}%` }}
            />
          </div>
        </div>
      </footer>
    </div>
  );
};
