export type MusicTrack = 'off' | 'menu' | 'team_select' | 'entrance';

interface TrackConfig {
  bpm: number;
  style: 'pop_sport' | 'pulse' | 'funk_phonk';
  bass: number[];
  arp: number[];
  lead: number[];
  pad: number[][];
  kickEvery: number;
  filterHz: number;
  leadGain: number;
}

// 100% offline-safe synthesized tracks using Web Audio API.
// Zero external MP3s, zero overlapping tracks, crisp Brazilian Funk / Phonk-inspired intro energy!
const TRACKS: Record<Exclude<MusicTrack, 'off'>, TrackConfig> = {
  menu: {
    bpm: 124,
    style: 'pop_sport',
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
    leadGain: 0.04,
  },
  team_select: {
    bpm: 118,
    style: 'pulse',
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
    filterHz: 1550,
    leadGain: 0.032,
  },
  // High-energy Brazilian Funk / Phonk-inspired intro beat (132 BPM, 808 slides, Tamborzão syncopation, cowbell lead)
  entrance: {
    bpm: 132,
    style: 'funk_phonk',
    // E minor / Phrygian phonk sub bassline
    bass: [41.2, 41.2, 41.2, 49.0, 43.65, 43.65, 38.89, 41.2],
    // Aggressive cowbell melody pattern (0 = rest)
    lead: [
      659.25, 0, 659.25, 783.99, 0, 659.25, 587.33, 0,
      659.25, 0, 880.0, 783.99, 0, 659.25, 622.25, 587.33,
      659.25, 0, 659.25, 783.99, 0, 987.77, 880.0, 0,
      783.99, 659.25, 0, 587.33, 622.25, 0, 659.25, 0,
    ],
    arp: [164.81, 246.94, 329.63, 246.94, 196.0, 246.94, 392.0, 246.94],
    pad: [
      [164.81, 196.0, 246.94],
      [174.61, 220.0, 261.63],
      [146.83, 196.0, 246.94],
      [164.81, 196.0, 246.94],
    ],
    kickEvery: 2,
    filterHz: 2800,
    leadGain: 0.068,
  },
};

class MusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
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
      this.masterGain.gain.value = this.enabled && this.currentTrack !== 'off' ? this.volume * 0.45 : 0;
      this.masterGain.connect(this.ctx.destination);
      this.createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createNoiseBuffer() {
    if (!this.ctx || this.noiseBuffer) return;
    const len = Math.floor(this.ctx.sampleRate * 0.2);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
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
    if (!enabled) {
      this.stopTimer();
      this.hardSilence();
      return;
    }
    this.syncGain();
    if (this.currentTrack !== 'off' && (this.unlocked || this.ctx?.state === 'running') && this.volume > 0.01) {
      this.startLoop();
    }
  }

  setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.volume <= 0.01) {
      this.stopTimer();
      this.hardSilence();
      return;
    }
    this.syncGain();
    if (this.currentTrack !== 'off' && this.enabled && this.unlocked && this.timer === null) {
      this.startLoop();
    }
  }

  private hardSilence() {
    if (!this.masterGain || !this.ctx) return;
    try {
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.setValueAtTime(0, this.ctx.currentTime);
    } catch {
      // Ignore
    }
  }

  private syncGain() {
    if (!this.masterGain || !this.ctx) return;
    const target = this.enabled && this.currentTrack !== 'off' ? this.volume * 0.45 : 0;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
  }

  playTrack(track: MusicTrack) {
    if (track === this.currentTrack && (this.timer !== null || !this.enabled || track === 'off')) return;
    this.currentTrack = track;
    this.step = 0;
    // Always stop existing loop first so tracks never overlap
    this.stopTimer();
    if (track === 'off') {
      this.hardSilence();
      return;
    }
    if (!this.enabled || this.volume <= 0.01) {
      this.hardSilence();
      return;
    }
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
    this.hardSilence();
  }

  /**
   * Optional brief impact boom + white-noise swell for cinematic intro logo / superstar reveals.
   */
  playIntroImpact() {
    if (!this.enabled || this.volume <= 0.01) return;
    const ctx = this.ensureContext();
    const dest = this.masterGain;
    if (!ctx || !dest || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.45);
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.55);

    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      const nGain = ctx.createGain();
      src.buffer = this.noiseBuffer;
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(480, now);
      filter.frequency.exponentialRampToValueAtTime(2800, now + 0.16);
      nGain.gain.setValueAtTime(0.16, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(dest);
      src.start(now);
      src.stop(now + 0.19);
    }
  }

  private stopTimer() {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  private startLoop() {
    this.stopTimer();
    if (this.currentTrack === 'off' || !this.enabled || this.volume <= 0.01) return;
    const cfg = TRACKS[this.currentTrack];
    // 16th-note resolution for funk/phonk, 8th-note for smooth menu music
    const stepMs =
      cfg.style === 'funk_phonk'
        ? Math.round((60 / cfg.bpm / 4) * 1000)
        : Math.round((60 / cfg.bpm / 2) * 1000);
    this.tick();
    this.timer = window.setInterval(() => this.tick(), stepMs);
  }

  private playFunkPhonkStep(ctx: AudioContext, dest: GainNode, cfg: TrackConfig, now: number, step: number) {
    const sixteenth = 60 / cfg.bpm / 4;
    const barStep = step % 16;

    // 1. Brazilian Funk "Tamborzão" syncopated punchy kick pattern: 0, 3, 6, 8, 10, 14
    if (barStep === 0 || barStep === 3 || barStep === 6 || barStep === 8 || barStep === 10 || barStep === 14) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(barStep === 0 || barStep === 8 ? 168 : 138, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.13);
      gain.gain.setValueAtTime(barStep === 0 || barStep === 8 ? 0.42 : 0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.17);
    }

    // 2. Heavy 808 Sub-Bass hit on downbeats & syncopation
    if (barStep === 0 || barStep === 6 || barStep === 10 || barStep === 12) {
      const freq = cfg.bass[Math.floor(step / 4) % cfg.bass.length];
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq * (barStep === 10 ? 1.12 : 1.0), now);
      osc.frequency.exponentialRampToValueAtTime(freq, now + 0.09);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(360, now);
      filter.frequency.exponentialRampToValueAtTime(140, now + sixteenth * 3.2);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + sixteenth * 3.5);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + sixteenth * 3.6);
    }

    // 3. Crisp Clap / Snare backbeat on 4 & 12
    if ((barStep === 4 || barStep === 12 || barStep === 15) && this.noiseBuffer) {
      const src = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      src.buffer = this.noiseBuffer;
      filter.type = 'bandpass';
      filter.frequency.value = barStep === 15 ? 2400 : 1600;
      filter.Q.value = 1.4;
      gain.gain.setValueAtTime(barStep === 15 ? 0.08 : 0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (barStep === 15 ? 0.045 : 0.095));
      src.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      src.start(now);
      src.stop(now + 0.11);
    }

    // 4. Driving Phonk hi-hat pulse
    if (barStep % 2 === 1 && this.noiseBuffer) {
      const src = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      src.buffer = this.noiseBuffer;
      filter.type = 'highpass';
      filter.frequency.value = 6500;
      gain.gain.setValueAtTime(barStep === 7 || barStep === 15 ? 0.055 : 0.032, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      src.start(now);
      src.stop(now + 0.035);
    }

    // 5. Iconic metallic Phonk Cowbell melodic hook (dual detuned square waves)
    const leadFreq = cfg.lead[step % cfg.lead.length];
    if (leadFreq > 0) {
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      filter.type = 'bandpass';
      filter.frequency.value = leadFreq * 1.45;
      filter.Q.value = 2.6;
      gain.gain.setValueAtTime(cfg.leadGain, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + sixteenth * 1.65);

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'square';
      osc2.type = 'square';
      osc1.frequency.setValueAtTime(leadFreq, now);
      osc2.frequency.setValueAtTime(leadFreq * 1.498, now); // crisp cowbell fifth interval
      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + sixteenth * 1.7);
      osc2.stop(now + sixteenth * 1.7);
    }
  }

  private tick() {
    if (this.currentTrack === 'off' || !this.enabled || this.volume <= 0.01) return;
    const ctx = this.ctx;
    const dest = this.masterGain;
    if (!ctx || !dest || ctx.state !== 'running') return;

    const cfg = TRACKS[this.currentTrack];
    const now = ctx.currentTime;
    const step = this.step;

    if (cfg.style === 'funk_phonk') {
      this.playFunkPhonkStep(ctx, dest, cfg, now, step);
      this.step = (this.step + 1) % 32;
      return;
    }

    const barIndex = Math.floor(step / 8) % cfg.pad.length;
    const beatDur = 60 / cfg.bpm / 2;

    if (step % cfg.kickEvery === 0) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(124, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + 0.14);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.19);
    }

    if (step % 2 === 1) {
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

    if (step % 2 === 0) {
      const freq = cfg.bass[Math.floor(step / 2) % cfg.bass.length];
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      filter.type = 'lowpass';
      filter.frequency.value = 540;
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + beatDur * 1.85);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + beatDur * 1.9);
    }

    const arpFreq = cfg.arp[step % cfg.arp.length];
    const arpOsc = ctx.createOscillator();
    const arpFilter = ctx.createBiquadFilter();
    const arpGain = ctx.createGain();
    arpOsc.type = 'triangle';
    arpOsc.frequency.setValueAtTime(arpFreq, now);
    arpFilter.type = 'lowpass';
    arpFilter.frequency.value = cfg.filterHz;
    arpGain.gain.setValueAtTime(0.044, now);
    arpGain.gain.exponentialRampToValueAtTime(0.001, now + beatDur * 0.92);
    arpOsc.connect(arpFilter);
    arpFilter.connect(arpGain);
    arpGain.connect(dest);
    arpOsc.start(now);
    arpOsc.stop(now + beatDur * 0.95);

    if (step % 8 === 0) {
      const chord = cfg.pad[barIndex];
      chord.forEach((f) => {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, now);
        filter.type = 'lowpass';
        filter.frequency.value = 760;
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.034, now + 0.16);
        gain.gain.exponentialRampToValueAtTime(0.001, now + beatDur * 8.1);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(dest);
        osc.start(now);
        osc.stop(now + beatDur * 8.2);
      });
    }

    const leadFreq = cfg.lead[step % cfg.lead.length];
    if (leadFreq > 0) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'triangle';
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
