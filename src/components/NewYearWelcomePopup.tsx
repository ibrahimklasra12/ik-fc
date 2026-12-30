import { useEffect, useRef, useState } from 'react';
import stadiumLaunchImg from '../assets/images/new_year_stadium_launch_1798557334654.jpg';
import { soundFx } from '../utils/soundFx';

interface NewYearWelcomePopupProps {
  onEnterGame: () => void;
}

interface FireworkSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

interface GoldenEmber {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  speed: number;
}

function playCelebrationChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i >= 3 ? 'triangle' : 'sine';
      const t = now + i * 0.1;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.08, t + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 1.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 1.4);
    });
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 2100);
  } catch {
    // Autoplay blocked or unsupported
  }
}

export function NewYearWelcomePopup({ onEnterGame }: NewYearWelcomePopupProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [entered, setEntered] = useState(false);
  const [closing, setClosing] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setEntered(true));
    const gestureSound = () => {
      playCelebrationChime();
    };
    window.addEventListener('pointerdown', gestureSound, { once: true, passive: true });
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('pointerdown', gestureSound);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.25);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const embers: GoldenEmber[] = Array.from({ length: width < 768 ? 42 : 78 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 16,
      vy: -(12 + Math.random() * 28),
      size: 1 + Math.random() * 2.4,
      alpha: 0.3 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
      speed: 1.5 + Math.random() * 2.5,
    }));

    const sparks: FireworkSpark[] = [];
    const palette = ['#FDE68A', '#FBBF24', '#FFFFFF', '#FEF08A', '#F59E0B', '#38BDF8'];

    const burst = (cx: number, cy: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.22;
        const speed = 65 + Math.random() * 210;
        sparks.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 40,
          size: 1.6 + Math.random() * 2.8,
          life: 0,
          maxLife: 1.1 + Math.random() * 0.95,
          color: palette[i % palette.length],
        });
      }
    };

    burst(width * 0.24, height * 0.28, 42);
    burst(width * 0.76, height * 0.25, 42);
    burst(width * 0.5, height * 0.2, 54);

    let cooldown = 0.65;
    let last = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      if (document.hidden) {
        last = now;
        rafId = requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      ctx.clearRect(0, 0, width, height);

      for (const e of embers) {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.phase += e.speed * dt;
        if (e.y < -12) {
          e.y = height + 12;
          e.x = Math.random() * width;
        }
        if (e.x < -12) e.x = width + 12;
        if (e.x > width + 12) e.x = -12;
        const twinkle = 0.55 + Math.sin(e.phase) * 0.45;
        ctx.globalAlpha = e.alpha * twinkle;
        ctx.fillStyle = '#FCD34D';
        ctx.fillRect(e.x - e.size * 0.5, e.y - e.size * 0.5, e.size, e.size);
      }

      cooldown -= dt;
      if (cooldown <= 0 && sparks.length < 220) {
        burst(
          width * (0.14 + Math.random() * 0.72),
          height * (0.14 + Math.random() * 0.34),
          28 + Math.floor(Math.random() * 14)
        );
        cooldown = 0.9 + Math.random() * 0.7;
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        s.vx *= 0.985;
        s.vy += 125 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const alpha = Math.max(0, 1 - s.life / s.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.color;
        ctx.fillRect(s.x - s.size * 0.5, s.y - s.size * 0.5, s.size * 1.4, s.size * 1.4);
      }
      ctx.globalAlpha = 1;
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    window.addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const handleLetsPlay = () => {
    if (closing) return;
    setClosing(true);
    soundFx.playConfirm();
    playCelebrationChime();
    window.setTimeout(() => {
      onEnterGame();
    }, 520);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-year-2027-title"
      className={`fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-8 overflow-y-auto bg-[#040711] transition-opacity duration-500 ease-out ${
        closing ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Premium Football Stadium Background */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
        {!imgFailed ? (
          <img
            src={stadiumLaunchImg}
            alt="Illuminated football stadium celebrating New Year 2027"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-center scale-[1.04] opacity-80"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-b from-[#0b132b] via-[#060914] to-[#03050c]" />
        )}
        <div
          className="absolute -top-24 -left-24 w-[55vw] h-[55vw] rounded-full opacity-30 mix-blend-screen"
          style={{
            background:
              'radial-gradient(circle, rgba(253,230,138,0.6) 0%, rgba(245,158,11,0.14) 45%, transparent 72%)',
          }}
        />
        <div
          className="absolute -top-24 -right-24 w-[55vw] h-[55vw] rounded-full opacity-30 mix-blend-screen"
          style={{
            background:
              'radial-gradient(circle, rgba(255,255,255,0.52) 0%, rgba(251,191,36,0.16) 45%, transparent 72%)',
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#040711]/75 via-[#050914]/55 to-[#03050c]/92" />
      </div>

      {/* Fireworks & Golden Embers Canvas */}
      <canvas ref={canvasRef} className="fixed inset-0 z-[1] pointer-events-none" aria-hidden="true" />

      {/* Cinematic Welcome Card */}
      <div
        className={`relative z-10 w-full max-w-2xl rounded-2xl border border-amber-300/50 bg-[#070b18]/82 backdrop-blur-md px-6 py-8 sm:px-10 sm:py-11 text-center shadow-[0_28px_90px_rgba(0,0,0,0.85),0_0_55px_rgba(251,191,36,0.2)] transition-all duration-700 ease-out ${
          entered && !closing ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-6 scale-95'
        }`}
      >
        <div
          className="absolute inset-x-10 top-0 h-[2px] bg-gradient-to-r from-transparent via-amber-300 to-transparent"
          aria-hidden="true"
        />

        <p className="font-display text-xs sm:text-sm font-extrabold tracking-[0.42em] uppercase text-amber-300 drop-shadow-[0_0_16px_rgba(251,191,36,0.65)]">
          ★ HAPPY NEW YEAR 2027 ★
        </p>

        <h1
          id="new-year-2027-title"
          className="mt-4 font-display font-black uppercase tracking-tight leading-[1.08] text-[clamp(1.65rem,4.4vw,2.75rem)] text-transparent bg-clip-text bg-gradient-to-b from-white via-amber-100 to-amber-400 drop-shadow-[0_4px_26px_rgba(251,191,36,0.45)]"
        >
          IBRAHIM KLASRA CREATED THIS GAME FOR YOU!
        </h1>

        <div className="my-5 mx-auto w-28 h-[1px] bg-gradient-to-r from-transparent via-amber-300/80 to-transparent" />

        <p className="font-body text-base sm:text-xl font-medium text-amber-50/95 leading-relaxed whitespace-pre-line drop-shadow-[0_2px_12px_rgba(0,0,0,0.85)]">
          {'Welcome to IK FC 2026.\nA New Year, A New Football Experience!'}
        </p>

        <button
          type="button"
          onClick={handleLetsPlay}
          className="mt-8 inline-flex items-center justify-center gap-2.5 px-10 py-3.5 rounded-lg bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-300 hover:from-white hover:to-amber-200 active:scale-[0.98] text-[#080d1a] font-display font-black text-sm sm:text-base tracking-[0.22em] uppercase shadow-[0_12px_38px_rgba(251,191,36,0.5)] transition-all cursor-pointer"
        >
          <span>LET&apos;S PLAY</span>
        </button>

        <p className="mt-5 font-label text-[11px] tracking-[0.24em] uppercase text-amber-200/75">
          1 January 2027 • Pakistan Standard Time
        </p>
      </div>
    </div>
  );
}
