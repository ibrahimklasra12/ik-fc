export type MusicTrack = 'off' | 'menu' | 'team_select' | 'entrance';

interface TrackConfig {
  bpm: number;
  bass: number[];
  arp: number[];
  lead: number[];
  pad: number[][];
  kickEvery: number;
  filterHz: number;
  leadGain: number;
}

// Energetic, tournament-inspired synthesized tracks using Web Audio API (100% offline-safe)
const TRACKS: Record<Exclude<MusicTrack, 'off'>, TrackConfig> = {
  menu: {
    bpm: 122,
    bass: [110, 110, 130.81, 130.81, 146.83, 146.83, 98, 98],
    arp: [220, 261.63, 329.63, 440, 261.63, 329.63, 392, 523.25, 293.66, 349.23, 440, 587.33, 196, 246.94, 293.66, 392],
    lead: [440, 0, 523.25, 0, 587.33, 523.25, 493.88, 0, 440, 0, 392, 440, 523.25, 0, 659.25, 0],
    pad: [
      [220, 261.63, 329.63],
      [261.63, 329.63, 392],
      [293.66, 349.23, 440],
      [196, 246.94, 293.66],
    ],
    kickEvery: 2,
    filterHz: 1850,
    leadGain: 0.042,
  },
  team_select: {
    bpm: 112,
    bass: [98, 98, 123.47, 123.47, 130.81, 130.81, 146.83, 110],
    arp: [196, 246.94, 293.66, 392, 246.94, 293.66, 392, 493.88, 261.63, 329.63, 392, 523.25, 293.66, 369.99, 440, 587.33],
    lead: [392, 0, 0, 493.88, 523.25, 0, 440, 0, 392, 0, 329.63, 392, 440, 0, 369.99, 0],
    pad: [
      [196, 246.94, 293.66],
      [246.94, 293.66, 392],
      [261.63, 329.63, 392],
      [293.66, 369.99, 440],
    ],
    kickEvery: 4,
    filterHz: 1450,
    leadGain: 0.032,
  },
  entrance: {
    bpm: 96,
    bass: [73.42, 73.42, 110, 110, 98, 98, 110, 110],
    arp: [146.83, 220, 293.66, 440, 164.81, 220, 329.63, 440, 196, 246.94, 293.66, 392, 220, 277.18, 329.63, 440],
    lead: [293.66, 0, 369.99, 440, 587.33, 0, 554.37, 440, 392, 0, 440, 493.88, 554.37, 0, 440, 0],
    pad: [
      [146.83, 220, 293.66, 369.99],
      [164.81, 220, 329.63, 440],
      [196, 246.94, 293.66, 392],
      [220, 277.18, 329.63, 440],
    ],
    kickEvery: 2,
    filterHz: 2150,
    leadGain: 0.055,
  },
};

class MusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private enabled = true;
  private volume = 0.55;
  private currentTrack: MusicTrack = 'off';
  private step = 0;
  private timer: number | null = null;
  private unlocked = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? this.volume * 0.42 : 0;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlockFromGesture() {
    this.unlocked = true;
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (this.currentTrack !== 'off' && this.timer === null && this.enabled && this.volume > 0.01) {
      this.startLoop();
    }
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    this.syncGain();
    if (!enabled) {
      this.stopTimer();
    } else if (this.currentTrack !== 'off' && this.unlocked) {
      this.startLoop();
    }
  }

  setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    this.syncGain();
    if (this.volume <= 0.01) {
      this.stopTimer();
    } else if (this.currentTrack !== 'off' && this.enabled && this.unlocked && this.timer === null) {
      this.startLoop();
    }
  }

  private syncGain() {
    if (!this.masterGain || !this.ctx) return;
    const target = this.enabled && this.currentTrack !== 'off' ? this.volume * 0.42 : 0;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.14);
  }

  playTrack(track: MusicTrack) {
    if (track === this.currentTrack) return;
    this.currentTrack = track;
    this.step = 0;
    this.stopTimer();
    if (track === 'off') {
      this.syncGain();
      return;
    }
    if (!this.enabled || this.volume <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.syncGain();
    if (this.unlocked || ctx.state === 'running') {
      this.startLoop();
    }
  }

  stop() {
    this.currentTrack = 'off';
    this.stopTimer();
    this.syncGain();
  }

  private stopTimer() {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  private startLoop() {
    this.stopTimer();
    if (this.currentTrack === 'off') return;
    const cfg = TRACKS[this.currentTrack];
    const eighthMs = Math.round((60 / cfg.bpm / 2) * 1000);
    this.tick();
    this.timer = window.setInterval(() => this.tick(), eighthMs);
  }

  private tick() {
    if (this.currentTrack === 'off' || !this.enabled || this.volume <= 0.01) return;
    const ctx = this.ctx;
    const dest = this.masterGain;
    if (!ctx || !dest || ctx.state !== 'running') return;

    const cfg = TRACKS[this.currentTrack];
    const now = ctx.currentTime;
    const step = this.step;
    const barIndex = Math.floor(step / 8) % cfg.pad.length;
    const beatDur = 60 / cfg.bpm / 2;

    // 1. Punchy tournament kick
    if (step % cfg.kickEvery === 0) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(124, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + 0.14);
      gain.gain.setValueAtTime(this.currentTrack === 'entrance' ? 0.3 : 0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.19);
    }

    // 2. Crisp offbeat hi-hat pulse
    if (step % 2 === 1 && this.currentTrack !== 'entrance') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(5200, now);
      gain.gain.setValueAtTime(0.012, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.035);
    }

    // 3. Driving synth bass
    if (step % 2 === 0) {
      const freq = cfg.bass[Math.floor(step / 2) % cfg.bass.length];
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      filter.type = 'lowpass';
      filter.frequency.value = this.currentTrack === 'entrance' ? 420 : 540;
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + beatDur * 1.85);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + beatDur * 1.9);
    }

    // 4. Shimmering arpeggio
    const arpFreq = cfg.arp[step % cfg.arp.length];
    const arpOsc = ctx.createOscillator();
    const arpFilter = ctx.createBiquadFilter();
    const arpGain = ctx.createGain();
    arpOsc.type = 'triangle';
    arpOsc.frequency.setValueAtTime(arpFreq, now);
    arpFilter.type = 'lowpass';
    arpFilter.frequency.value = cfg.filterHz;
    arpGain.gain.setValueAtTime(0.048, now);
    arpGain.gain.exponentialRampToValueAtTime(0.001, now + beatDur * 0.92);
    arpOsc.connect(arpFilter);
    arpFilter.connect(arpGain);
    arpGain.connect(dest);
    arpOsc.start(now);
    arpOsc.stop(now + beatDur * 0.95);

    // 5. Anthem pad chord on start of each bar
    if (step % 8 === 0) {
      const chord = cfg.pad[barIndex];
      chord.forEach((f) => {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, now);
        filter.type = 'lowpass';
        filter.frequency.value = this.currentTrack === 'entrance' ? 980 : 760;
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.036, now + 0.16);
        gain.gain.exponentialRampToValueAtTime(0.001, now + beatDur * 8.1);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(dest);
        osc.start(now);
        osc.stop(now + beatDur * 8.2);
      });
    }

    // 6. Heroic lead melody phrase
    const leadFreq = cfg.lead[step % cfg.lead.length];
    if (leadFreq > 0) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = this.currentTrack === 'entrance' ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(leadFreq, now);
      filter.type = 'lowpass';
      filter.frequency.value = cfg.filterHz + 400;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(cfg.leadGain, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + beatDur * 1.9);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + beatDur * 1.95);
    }

    this.step = (this.step + 1) % 32;
  }
}

export const musicEngine = new MusicEngine();
