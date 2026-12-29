import { FormEvent, useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Lock, User, Volume2, VolumeX, X } from 'lucide-react';
import stadiumLaunchImg from '../assets/images/new_year_stadium_launch_1798557334654.jpg';
import {
  CountdownParts,
  getCountdownParts,
  setupAdminCodeOnServer,
  verifyAdminCodeOnServer,
} from '../utils/launchGate';
import { musicEngine } from '../utils/musicEngine';
import { soundFx } from '../utils/soundFx';
import { AboutCreatorModal } from './AboutCreator';
import { LaunchBallCanvas } from './LaunchBallCanvas';

interface NewYearLaunchScreenProps {
  nowUtcMs: number;
  celebrating: boolean;
  needsAdminSetup: boolean;
  onAdminUnlock: () => void;
  onEnterGame: () => void;
  onRefreshStatus: () => void;
}

interface EmberParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  twinklePhase: number;
  twinkleSpeed: number;
  isGold: boolean;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
}

function playNewYearFanfare() {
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
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx >= 3 ? 'triangle' : 'sine';
      const t = now + idx * 0.11;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.09, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 1.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 1.5);
    });
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 2400);
  } catch {
    // Autoplay blocked or Web Audio unavailable
  }
}

function padTwo(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

export function NewYearLaunchScreen({
  nowUtcMs,
  celebrating,
  needsAdminSetup,
  onAdminUnlock,
  onEnterGame,
  onRefreshStatus,
}: NewYearLaunchScreenProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [audioOn, setAudioOn] = useState(true);
  const [audioStarted, setAudioStarted] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [setupMode, setSetupMode] = useState(needsAdminSetup);
  const [codeInput, setCodeInput] = useState('');
  const [confirmInput, setConfirmInput] = useState('');
  const [codeError, setCodeError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const [celebrationPlayed, setCelebrationPlayed] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const celebratingRef = useRef(celebrating);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    celebratingRef.current = celebrating;
  }, [celebrating]);

  useEffect(() => {
    setSetupMode(needsAdminSetup);
  }, [needsAdminSetup]);

  const countdown: CountdownParts = getCountdownParts(nowUtcMs);

  // Start cinematic entrance music + subtle stadium crowd on first gesture when unmuted
  useEffect(() => {
    musicEngine.setEnabled(audioOn);
    musicEngine.setVolume(audioOn ? 0.52 : 0);
    if (audioOn) {
      musicEngine.playTrack('entrance');
    } else {
      musicEngine.stop();
      soundFx.stopAmbience();
    }
  }, [audioOn]);

  useEffect(() => {
    const startOnGesture = () => {
      if (!audioOn) return;
      musicEngine.unlockFromGesture();
      musicEngine.playTrack('entrance');
      soundFx.setEnabled(true);
      soundFx.setCrowdExcitement(0.28);
      soundFx.startAmbience();
      setAudioStarted(true);
    };
    window.addEventListener('pointerdown', startOnGesture, { once: true, passive: true });
    window.addEventListener('keydown', startOnGesture, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', startOnGesture);
      window.removeEventListener('keydown', startOnGesture);
      soundFx.stopAmbience();
    };
  }, [audioOn]);

  // Trigger celebratory roar & New Year chime once when launch unlocks
  useEffect(() => {
    if (!celebrating || celebrationPlayed) return;
    setCelebrationPlayed(true);
    if (audioOn) {
      playNewYearFanfare();
      soundFx.setCrowdExcitement(0.95);
      soundFx.playCelebrationSurge();
    }
  }, [celebrating, celebrationPlayed, audioOn]);

  // Focus password input when Admin modal opens & handle Escape
  useEffect(() => {
    if (!adminOpen) return;
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAdminOpen(false);
        setCodeError('');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKey);
    };
  }, [adminOpen]);

  // Lightweight golden embers + celebratory firework burst canvas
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
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const emberCount = width < 768 ? 34 : 62;
    const embers: EmberParticle[] = Array.from({ length: emberCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 14,
      vy: -(10 + Math.random() * 22),
      size: 1.0 + Math.random() * 2.2,
      alpha: 0.28 + Math.random() * 0.52,
      twinklePhase: Math.random() * Math.PI * 2,
      twinkleSpeed: 1.4 + Math.random() * 2.4,
      isGold: Math.random() < 0.72,
    }));

    const bursts: BurstParticle[] = [];
    const colors = ['#FDE68A', '#FBBF24', '#FFFFFF', '#FEF3C7', '#F59E0B'];

    const spawnFirework = (cx: number, cy: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
        const speed = 55 + Math.random() * 195;
        bursts.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 35,
          size: 1.5 + Math.random() * 2.6,
          alpha: 1,
          life: 0,
          maxLife: 1.1 + Math.random() * 0.9,
          color: colors[i % colors.length],
        });
      }
    };

    let burstCooldown = 1.6;
    let celebWaveDone = false;
    let lastTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      for (const p of embers) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.twinklePhase += p.twinkleSpeed * dt;
        if (p.y < -10) {
          p.y = height + 10;
          p.x = Math.random() * width;
        }
        if (p.x < -10) p.x = width + 10;
        if (p.x > width + 10) p.x = -10;

        const twinkle = 0.55 + Math.sin(p.twinklePhase) * 0.45;
        ctx.globalAlpha = p.alpha * twinkle;
        ctx.fillStyle = p.isGold ? '#FCD34D' : '#F8FAFC';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      burstCooldown -= dt;
      if (celebratingRef.current && !celebWaveDone) {
        celebWaveDone = true;
        spawnFirework(width * 0.25, height * 0.3, 44);
        spawnFirework(width * 0.75, height * 0.28, 44);
        spawnFirework(width * 0.5, height * 0.24, 56);
        burstCooldown = 0.45;
      } else if (burstCooldown <= 0) {
        if (celebratingRef.current) {
          spawnFirework(
            width * (0.16 + Math.random() * 0.68),
            height * (0.16 + Math.random() * 0.36),
            36
          );
          burstCooldown = 0.5 + Math.random() * 0.35;
        } else {
          spawnFirework(
            width * (0.18 + Math.random() * 0.64),
            height * (0.12 + Math.random() * 0.24),
            18
          );
          burstCooldown = 2.6 + Math.random() * 2.2;
        }
      }

      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.life += dt;
        if (b.life >= b.maxLife) {
          bursts.splice(i, 1);
          continue;
        }
        b.vx *= 0.985;
        b.vy += 120 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.alpha = 1 - b.life / b.maxLife;

        ctx.globalAlpha = Math.max(0, b.alpha);
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.size, 0, Math.PI * 2);
        ctx.fill();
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

  const handleToggleAudio = () => {
    const next = !audioOn;
    setAudioOn(next);
    if (next) {
      musicEngine.setEnabled(true);
      musicEngine.unlockFromGesture();
      musicEngine.playTrack('entrance');
      soundFx.setEnabled(true);
      soundFx.setCrowdExcitement(0.28);
      soundFx.startAmbience();
      soundFx.playClick();
      setAudioStarted(true);
    } else {
      musicEngine.setEnabled(false);
      musicEngine.stop();
      soundFx.stopAmbience();
    }
  };

  const handleAdminSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setCodeError('');

    if (setupMode) {
      if (codeInput.length < 4) {
        setCodeError('Choose a code with at least 4 characters.');
        return;
      }
      if (codeInput !== confirmInput) {
        setCodeError('Codes do not match.');
        return;
      }
      setSubmitting(true);
      const res = await setupAdminCodeOnServer(codeInput);
      setSubmitting(false);
      if (res.ok) {
        soundFx.playConfirm();
        setAdminOpen(false);
        setCodeInput('');
        setConfirmInput('');
        onAdminUnlock();
      } else {
        setCodeError(res.error || 'Setup failed.');
        onRefreshStatus();
      }
      return;
    }

    setSubmitting(true);
    const res = await verifyAdminCodeOnServer(codeInput);
    setSubmitting(false);

    if (res.ok) {
      soundFx.playConfirm();
      setCodeError('');
      setAdminOpen(false);
      setCodeInput('');
      onAdminUnlock();
    } else if (res.needsSetup) {
      setSetupMode(true);
      setCodeError('First-time setup required. Set your private administrator code below.');
    } else {
      setCodeError(res.error || 'Invalid administrator code.');
      setCodeInput('');
      inputRef.current?.focus();
    }
  };

  const units = [
    { label: 'DAYS', value: padTwo(countdown.days) },
    { label: 'HOURS', value: padTwo(countdown.hours) },
    { label: 'MINUTES', value: padTwo(countdown.minutes) },
    { label: 'SECONDS', value: padTwo(countdown.seconds) },
  ];

  return (
    <div className="relative min-h-[100dvh] w-full overflow-x-hidden overflow-y-auto bg-[#060913] text-white flex flex-col justify-between pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
      {/* Massive Illuminated Stadium Backdrop */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
        {!imgFailed ? (
          <img
            src={stadiumLaunchImg}
            alt="Massive illuminated football stadium at night with golden fireworks"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-center scale-[1.03] opacity-75"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-b from-[#0b132b] via-[#070b16] to-[#04060d]" />
        )}

        {/* Golden & white stadium floodlight glow cones */}
        <div
          className="absolute -top-24 -left-24 w-[52vw] h-[52vw] rounded-full opacity-25 mix-blend-screen"
          style={{
            background:
              'radial-gradient(circle, rgba(253,230,138,0.55) 0%, rgba(245,158,11,0.12) 42%, transparent 72%)',
          }}
        />
        <div
          className="absolute -top-24 -right-24 w-[52vw] h-[52vw] rounded-full opacity-25 mix-blend-screen"
          style={{
            background:
              'radial-gradient(circle, rgba(255,255,255,0.5) 0%, rgba(251,191,36,0.14) 44%, transparent 74%)',
          }}
        />

        {/* Deep cinematic contrast scrims for crisp WCAG AA legibility */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#050811]/82 via-[#060a16]/52 to-[#04060e]/92" />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(6,10,22,0.56) 0%, rgba(4,6,14,0.82) 100%)',
          }}
        />
      </div>

      {/* Golden & White Celebration Particle / Firework Canvas */}
      <canvas
        ref={canvasRef}
        className="fixed inset-0 z-[1] pointer-events-none"
        aria-hidden="true"
      />

      {/* Top Controls Bar */}
      <header className="relative z-20 w-full flex flex-wrap items-center justify-between gap-2 px-4 sm:px-8 pt-4 sm:pt-5">
        <div className="flex items-center gap-2.5 text-[11px] sm:text-xs font-semibold tracking-[0.26em] text-amber-200/90 uppercase select-none">
          <span className="h-[1px] w-6 bg-amber-300/70" aria-hidden="true" />
          <span>Version 1.0</span>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={() => setCreatorOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold tracking-[0.14em] uppercase text-white/90 hover:text-amber-200 border border-white/20 hover:border-amber-300/60 bg-black/35 hover:bg-black/55 rounded transition-colors cursor-pointer"
          >
            <User className="w-3.5 h-3.5 text-amber-300" />
            <span className="hidden sm:inline">ABOUT THE CREATOR</span>
          </button>

          <button
            type="button"
            onClick={handleToggleAudio}
            aria-label={audioOn ? 'Mute launch music' : 'Play launch music'}
            className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold tracking-[0.14em] uppercase text-white/90 hover:text-amber-200 border border-white/20 hover:border-amber-300/60 bg-black/35 hover:bg-black/55 rounded transition-colors cursor-pointer"
          >
            {audioOn && audioStarted ? (
              <Volume2 className="w-3.5 h-3.5 text-amber-300" />
            ) : audioOn ? (
              <Volume2 className="w-3.5 h-3.5 text-white/80" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-white/60" />
            )}
            <span className="hidden sm:inline">{audioOn ? 'Sound On' : 'Muted'}</span>
          </button>

          {!celebrating && (
            <button
              type="button"
              onClick={() => {
                setCodeError('');
                onRefreshStatus();
                setAdminOpen(true);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold tracking-[0.16em] uppercase text-amber-200/85 hover:text-white border border-amber-300/35 hover:border-amber-300/80 bg-black/40 hover:bg-amber-500/20 rounded transition-colors cursor-pointer"
            >
              <Lock className="w-3 h-3" />
              <span>ADMIN ACCESS</span>
            </button>
          )}
        </div>
      </header>

      {/* Center Stage: Announcement or Unlock Celebration */}
      <main className="relative z-10 flex-1 w-full max-w-5xl mx-auto px-4 sm:px-8 py-4 sm:py-6 flex flex-col items-center justify-center text-center">
        {/* Real-Time Rotating 3D Football Showcase */}
        <div
          className={`relative transition-transform duration-700 ${
            celebrating ? 'scale-105 mb-2' : 'mb-1 sm:mb-2'
          }`}
        >
          <div
            className="absolute inset-0 rounded-full pointer-events-none"
            style={{
              background:
                'radial-gradient(circle, rgba(251,191,36,0.28) 0%, rgba(255,255,255,0.08) 45%, transparent 72%)',
            }}
          />
          <LaunchBallCanvas
            celebrating={celebrating}
            className="w-[150px] h-[150px] sm:w-[196px] sm:h-[196px] md:w-[216px] md:h-[216px]"
          />
        </div>

        {celebrating ? (
          <div className="flex flex-col items-center gap-4 transition-all duration-500 ease-out">
            <p className="font-display text-[13px] sm:text-sm font-bold tracking-[0.38em] uppercase text-amber-300">
              Official Launch Live
            </p>
            <h1 className="font-display font-black uppercase tracking-tight leading-[0.95] text-[clamp(2.3rem,6.5vw,4.75rem)] text-transparent bg-clip-text bg-gradient-to-b from-white via-amber-100 to-amber-400 drop-shadow-[0_6px_30px_rgba(251,191,36,0.35)]">
              HAPPY NEW YEAR 2027!
            </h1>
            <p className="font-display font-bold uppercase tracking-[0.18em] text-[clamp(1.05rem,2.5vw,1.65rem)] text-white drop-shadow-[0_2px_16px_rgba(0,0,0,0.75)]">
              WELCOME TO IKFC 2027!
            </p>
            <button
              type="button"
              onClick={onEnterGame}
              className="mt-3 px-8 py-3.5 bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-300 hover:from-white hover:to-amber-200 text-[#090d16] font-display font-extrabold text-sm tracking-[0.2em] uppercase rounded shadow-[0_10px_34px_rgba(251,191,36,0.45)] transition-all cursor-pointer"
            >
              Enter Stadium
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center w-full">
            <h1 className="font-display font-black uppercase tracking-[-0.02em] leading-[0.92] text-[clamp(2.9rem,8vw,5.75rem)] text-transparent bg-clip-text bg-gradient-to-b from-white via-[#FFF7DC] to-[#E5B84B] drop-shadow-[0_10px_35px_rgba(0,0,0,0.8)]">
              IKFC 2027
            </h1>

            <p className="mt-2 sm:mt-3 font-display font-extrabold uppercase tracking-[0.42em] text-[clamp(1rem,2.4vw,1.45rem)] text-amber-300 drop-shadow-[0_2px_14px_rgba(0,0,0,0.85)]">
              COMING SOON
            </p>

            <p className="mt-2 sm:mt-2.5 text-[14px] sm:text-lg font-semibold uppercase tracking-[0.06em] text-white/95 max-w-2xl drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
              &ldquo;THIS GAME WILL LAUNCH ON NEW YEAR 2027!&rdquo;
            </p>

            {/* Countdown Header + Tabular Time Units */}
            <div className="mt-6 sm:mt-8 w-full max-w-2xl">
              <p className="font-display text-[11px] sm:text-xs font-bold tracking-[0.3em] uppercase text-amber-200/90 mb-3 sm:mb-4">
                IKFC 2027 IS LAUNCHING IN...
              </p>

              <div className="grid grid-cols-4 gap-2 sm:gap-4" role="timer" aria-live="off">
                {units.map((unit) => (
                  <div
                    key={unit.label}
                    className="relative flex flex-col items-center justify-center py-3 sm:py-5 px-2 bg-[#070b15]/80 border border-amber-300/30 rounded-lg shadow-[0_12px_36px_rgba(0,0,0,0.55)]"
                  >
                    <div
                      className="absolute inset-x-3 top-0 h-[1px] bg-gradient-to-r from-transparent via-amber-200/75 to-transparent"
                      aria-hidden="true"
                    />
                    <span className="font-mono font-bold tabular-nums leading-none text-[clamp(1.75rem,5.2vw,3.4rem)] text-white drop-shadow-[0_0_22px_rgba(251,191,36,0.28)]">
                      {unit.value}
                    </span>
                    <span className="mt-1.5 sm:mt-2 font-label text-[10px] sm:text-[11px] font-semibold tracking-[0.22em] text-amber-200/85 uppercase">
                      {unit.label}
                    </span>
                  </div>
                ))}
              </div>

              <p className="mt-3 sm:mt-3.5 text-[11px] sm:text-xs tracking-[0.12em] uppercase text-slate-300/80">
                1 January 2027 &bull; 12:00 AM Pakistan Standard Time (UTC+5)
              </p>
            </div>
          </div>
        )}
      </main>

      {/* Footer Signature */}
      <footer className="relative z-10 w-full px-4 sm:px-8 pb-5 pt-2 flex flex-col items-center justify-center gap-1 text-center">
        <div className="w-24 h-[1px] bg-gradient-to-r from-transparent via-amber-300/55 to-transparent mb-1" />
        <p className="font-display text-[12px] sm:text-[13px] font-bold tracking-[0.32em] uppercase text-white/90">
          MADE BY IBRAHIM KLASRA
        </p>
      </footer>

      {/* Official Owner Profile Modal */}
      <AboutCreatorModal open={creatorOpen} onClose={() => setCreatorOpen(false)} />

      {/* Server-Verified Admin Access Code Modal */}
      {adminOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setAdminOpen(false);
              setCodeError('');
            }
          }}
        >
          <div className="w-full max-w-sm bg-[#0a0f1e] border border-amber-300/35 rounded-xl shadow-[0_24px_70px_rgba(0,0,0,0.85)] overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-amber-300" />
                <h2
                  id="admin-modal-title"
                  className="font-display text-sm font-bold tracking-[0.2em] uppercase text-white"
                >
                  {setupMode ? 'ADMIN SETUP' : 'ADMIN ACCESS'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAdminOpen(false);
                  setCodeError('');
                }}
                aria-label="Close admin access dialog"
                className="p-1 text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAdminSubmit} className="p-5 flex flex-col gap-4">
              <p className="text-xs leading-relaxed text-slate-300">
                {setupMode
                  ? 'Set your private administrator code once on the server. It is hashed securely and never stored in browser files.'
                  : 'Enter the administrator code to unlock IKFC 2027 securely before the official New Year launch.'}
              </p>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="ikfc-admin-code"
                  className="text-[11px] font-semibold tracking-[0.18em] uppercase text-amber-200/90"
                >
                  {setupMode ? 'New Administrator Code' : 'Access Code'}
                </label>
                <div className="relative">
                  <input
                    ref={inputRef}
                    id="ikfc-admin-code"
                    type={showCode ? 'text' : 'password'}
                    autoComplete="off"
                    value={codeInput}
                    onChange={(e) => {
                      setCodeInput(e.target.value);
                      if (codeError) setCodeError('');
                    }}
                    placeholder={setupMode ? 'Create admin code' : 'Enter access code'}
                    className="w-full px-3.5 py-2.5 pr-10 text-sm bg-[#060913] text-white placeholder:text-slate-500 border border-white/20 focus:border-amber-300 rounded-lg outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCode((s) => !s)}
                    aria-label={showCode ? 'Hide code' : 'Show code'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-amber-200 transition-colors cursor-pointer"
                  >
                    {showCode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {setupMode && (
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="ikfc-admin-code-confirm"
                    className="text-[11px] font-semibold tracking-[0.18em] uppercase text-amber-200/90"
                  >
                    Confirm Code
                  </label>
                  <input
                    id="ikfc-admin-code-confirm"
                    type={showCode ? 'text' : 'password'}
                    autoComplete="off"
                    value={confirmInput}
                    onChange={(e) => {
                      setConfirmInput(e.target.value);
                      if (codeError) setCodeError('');
                    }}
                    placeholder="Re-enter admin code"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#060913] text-white placeholder:text-slate-500 border border-white/20 focus:border-amber-300 rounded-lg outline-none transition-colors"
                  />
                </div>
              )}

              {codeError && (
                <p className="text-xs text-red-400 font-medium" role="alert">
                  {codeError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setAdminOpen(false);
                    setCodeError('');
                  }}
                  className="px-4 py-2 text-xs font-semibold tracking-[0.14em] uppercase text-slate-300 hover:text-white border border-white/15 hover:border-white/35 rounded-lg transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-xs font-bold tracking-[0.16em] uppercase text-[#090d16] bg-gradient-to-r from-amber-300 to-yellow-400 hover:from-white hover:to-amber-200 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                >
                  {submitting ? 'Checking...' : setupMode ? 'Save & Unlock' : 'Unlock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
