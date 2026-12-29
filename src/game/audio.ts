import type { GameSettings } from './types';

// Upbeat 64-step (4-bar loop x2) 8-bit / 16-bit chiptune mining tycoon soundtrack (~146 BPM 16th/8th feel)
// Frequencies in Hz (0 = rest)
const LEAD_NOTES = [
  // Bar 1 (C major heroic arcade riff)
  523.25, 0, 659.25, 0, 783.99, 659.25, 587.33, 0,
  523.25, 0, 392.0, 0, 440.0, 493.88, 523.25, 0,
  // Bar 2 (F -> G lift)
  698.46, 0, 659.25, 0, 587.33, 0, 523.25, 0,
  587.33, 659.25, 783.99, 0, 659.25, 587.33, 493.88, 0,
  // Bar 3 (Am -> Em catchy bounce)
  880.0, 0, 783.99, 0, 659.25, 587.33, 523.25, 0,
  659.25, 0, 783.99, 880.0, 783.99, 0, 659.25, 0,
  // Bar 4 (F -> G -> C turnaround)
  698.46, 783.99, 880.0, 0, 783.99, 659.25, 587.33, 0,
  659.25, 0, 587.33, 0, 523.25, 0, 0, 0,
];

const BASS_NOTES = [
  // Bar 1 (C)
  130.81, 0, 196.0, 0, 130.81, 0, 196.0, 0,
  130.81, 0, 196.0, 0, 146.83, 0, 164.81, 0,
  // Bar 2 (F -> G)
  174.61, 0, 261.63, 0, 174.61, 0, 220.0, 0,
  196.0, 0, 293.66, 0, 196.0, 0, 246.94, 0,
  // Bar 3 (Am -> Em)
  110.0, 0, 164.81, 0, 110.0, 0, 164.81, 0,
  164.81, 0, 246.94, 0, 164.81, 0, 196.0, 0,
  // Bar 4 (F -> G -> C)
  174.61, 0, 261.63, 0, 196.0, 0, 293.66, 0,
  130.81, 0, 196.0, 0, 130.81, 0, 0, 0,
];

const ARP_NOTES = [
  // Bar 1 (C)
  261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 261.63, 329.63,
  261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 261.63, 329.63,
  // Bar 2 (F -> G)
  349.23, 440.0, 523.25, 440.0, 349.23, 440.0, 523.25, 440.0,
  392.0, 493.88, 587.33, 493.88, 392.0, 493.88, 587.33, 493.88,
  // Bar 3 (Am -> Em)
  220.0, 261.63, 329.63, 440.0, 329.63, 261.63, 220.0, 261.63,
  329.63, 392.0, 493.88, 392.0, 329.63, 392.0, 493.88, 392.0,
  // Bar 4 (F -> G -> C)
  349.23, 440.0, 523.25, 440.0, 392.0, 493.88, 587.33, 493.88,
  261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 261.63, 0,
];

// 1 = kick, 2 = hi-hat, 3 = snare
const DRUM_PATTERN = [
  1, 2, 0, 2, 3, 2, 1, 2, 1, 2, 0, 2, 3, 2, 2, 2,
];

class GameAudioEngine {
  private ctx: AudioContext | null = null;
  private musicMasterGain: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private sequencerId: number | null = null;
  private stepIndex = 0;
  private musicStarted = false;
  private isAppInBackground = false;
  private lifecycleBound = false;
  private settings: Pick<GameSettings, 'sfxEnabled' | 'musicEnabled' | 'muted'> = {
    sfxEnabled: true,
    musicEnabled: true,
    muted: false,
  };

  constructor() {
    this.bindLifecycleListeners();
  }

  private bindLifecycleListeners(): void {
    if (typeof window === 'undefined' || this.lifecycleBound) return;
    this.lifecycleBound = true;

    const handleVisibility = () => {
      if (document.hidden || document.visibilityState === 'hidden') {
        this.pauseForBackground();
      } else {
        this.resumeFromBackground();
      }
    };

    const handleHide = () => this.pauseForBackground();
    const handleShow = () => this.resumeFromBackground();

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handleHide);
    window.addEventListener('pageshow', handleShow);
    window.addEventListener('blur', handleHide);
    window.addEventListener('focus', handleShow);

    // Native Android lifecycle hook invoked by MainActivity.java onPause / onStop / onResume
    (
      window as unknown as { __onAppLifecycleChange?: (state: 'pause' | 'resume') => void }
    ).__onAppLifecycleChange = (state: 'pause' | 'resume') => {
      if (state === 'pause') {
        this.pauseForBackground();
      } else {
        this.resumeFromBackground();
      }
    };
  }

  public pauseForBackground(): void {
    this.isAppInBackground = true;
    this.stopSequencer();
    if (this.musicMasterGain && this.ctx) {
      try {
        this.musicMasterGain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.musicMasterGain.gain.setValueAtTime(0, this.ctx.currentTime);
      } catch {
        // ignore audio errors
      }
    }
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => undefined);
    }
  }

  public resumeFromBackground(): void {
    this.isAppInBackground = false;
    if (typeof document !== 'undefined' && document.hidden) return;
    if (!this.musicStarted || this.settings.muted || !this.settings.musicEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.musicMasterGain) {
      this.musicMasterGain.gain.setTargetAtTime(0.16, ctx.currentTime, 0.08);
    }
    this.startSequencer();
  }

  private stopSequencer(): void {
    if (this.sequencerId !== null) {
      window.clearInterval(this.sequencerId);
      this.sequencerId = null;
    }
  }

  public syncSettings(settings: Pick<GameSettings, 'sfxEnabled' | 'musicEnabled' | 'muted'>): void {
    this.settings = { ...settings };
    if (settings.muted || !settings.musicEnabled) {
      this.stopSequencer();
      if (this.musicMasterGain && this.ctx) {
        this.musicMasterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
      }
      return;
    }
    if (this.musicMasterGain && this.ctx && !this.isAppInBackground) {
      this.musicMasterGain.gain.setTargetAtTime(0.16, this.ctx.currentTime, 0.08);
    }
    if (this.musicStarted && !this.isAppInBackground && this.sequencerId === null) {
      this.startSequencer();
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined' || this.isAppInBackground) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended' && !this.isAppInBackground) {
      this.ctx.resume().catch(() => undefined);
    }
    if (!this.musicMasterGain && this.ctx) {
      const master = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 2600; // crisp 8-bit sparkle without harsh high-end fatigue
      master.gain.value = !this.settings.muted && this.settings.musicEnabled ? 0.16 : 0;
      filter.connect(master);
      master.connect(this.ctx.destination);
      this.musicFilter = filter;
      this.musicMasterGain = master;
    }
    if (!this.noiseBuffer && this.ctx) {
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 0.2);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        // slightly stepped noise for authentic NES/GameBoy percussive grit
        data[i] = i % 2 === 0 ? Math.random() * 2 - 1 : data[Math.max(0, i - 1)];
      }
      this.noiseBuffer = buffer;
    }
    return this.ctx;
  }

  private playMusicNote(
    freq: number,
    durationSec: number,
    volume: number,
    type: OscillatorType,
    detuneCents = 0
  ): void {
    if (
      !freq ||
      this.isAppInBackground ||
      this.settings.muted ||
      !this.settings.musicEnabled
    ) {
      return;
    }
    const ctx = this.ctx;
    const dest = this.musicFilter || this.musicMasterGain;
    if (!ctx || !dest || ctx.state !== 'running') return;
    try {
      const start = ctx.currentTime + 0.008;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (detuneCents !== 0) {
        osc.detune.setValueAtTime(detuneCents, start);
      }
      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(volume, start + 0.008);
      env.gain.setValueAtTime(volume * 0.72, start + durationSec * 0.55);
      env.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);
      osc.connect(env);
      env.connect(dest);
      osc.start(start);
      osc.stop(start + durationSec + 0.02);
    } catch {
      // ignore synth errors
    }
  }

  private playDrum(hit: number): void {
    if (this.isAppInBackground || this.settings.muted || !this.settings.musicEnabled) return;
    const ctx = this.ctx;
    const dest = this.musicFilter || this.musicMasterGain;
    if (!ctx || !dest || ctx.state !== 'running') return;
    const start = ctx.currentTime + 0.008;

    try {
      if (hit === 1) {
        // 8-bit pitch-drop kick
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(160, start);
        osc.frequency.exponentialRampToValueAtTime(42, start + 0.09);
        env.gain.setValueAtTime(0.32, start);
        env.gain.exponentialRampToValueAtTime(0.0001, start + 0.11);
        osc.connect(env);
        env.connect(dest);
        osc.start(start);
        osc.stop(start + 0.12);
      } else if (hit === 2 && this.noiseBuffer) {
        // Crisp 8-bit hi-hat tick
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 5000;
        const env = ctx.createGain();
        env.gain.setValueAtTime(0.08, start);
        env.gain.exponentialRampToValueAtTime(0.0001, start + 0.035);
        src.connect(hp);
        hp.connect(env);
        env.connect(dest);
        src.start(start);
        src.stop(start + 0.045);
      } else if (hit === 3 && this.noiseBuffer) {
        // Punchy retro snare burst
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1800;
        const env = ctx.createGain();
        env.gain.setValueAtTime(0.18, start);
        env.gain.exponentialRampToValueAtTime(0.0001, start + 0.09);
        src.connect(bp);
        bp.connect(env);
        env.connect(dest);
        src.start(start);
        src.stop(start + 0.1);
      }
    } catch {
      // ignore drum errors
    }
  }

  private startSequencer(): void {
    if (typeof window === 'undefined' || this.sequencerId !== null || this.isAppInBackground) {
      return;
    }
    const stepMs = 155; // brisk, joyful 8-bit / 16-bit arcade groove
    this.sequencerId = window.setInterval(() => {
      if (
        this.isAppInBackground ||
        (typeof document !== 'undefined' && document.hidden)
      ) {
        this.pauseForBackground();
        return;
      }
      if (this.settings.muted || !this.settings.musicEnabled) return;
      const i = this.stepIndex % LEAD_NOTES.length;
      this.stepIndex = (this.stepIndex + 1) % LEAD_NOTES.length;

      const lead = LEAD_NOTES[i];
      if (lead > 0) {
        this.playMusicNote(lead, 0.18, 0.14, 'square', -4);
        this.playMusicNote(lead, 0.18, 0.06, 'sawtooth', 6); // subtle 16-bit chorus shimmer
      }

      const bass = BASS_NOTES[i];
      if (bass > 0) {
        this.playMusicNote(bass, 0.22, 0.28, 'triangle');
      }

      const arp = ARP_NOTES[i];
      if (arp > 0) {
        this.playMusicNote(arp, 0.085, 0.055, 'square');
      }

      const drum = DRUM_PATTERN[i % DRUM_PATTERN.length];
      if (drum > 0) {
        this.playDrum(drum);
      }
    }, stepMs);
  }

  public startAmbient(): void {
    this.musicStarted = true;
    if (this.isAppInBackground || (typeof document !== 'undefined' && document.hidden)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.musicMasterGain) {
      const target = !this.settings.muted && this.settings.musicEnabled ? 0.16 : 0;
      this.musicMasterGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
    }
    this.startSequencer();
  }

  public unlockFromGesture(): void {
    if (!this.musicStarted || this.isAppInBackground) return;
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => undefined);
    }
    if (!this.settings.muted && this.settings.musicEnabled && this.sequencerId === null) {
      this.startSequencer();
    }
  }

  private playTone(
    freq: number,
    endFreq: number,
    durationSec: number,
    volume: number,
    type: OscillatorType = 'square',
    delaySec = 0
  ): void {
    if (this.isAppInBackground || this.settings.muted || !this.settings.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const start = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), start + durationSec);
      }
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(volume, start + 0.006);
      gain.gain.setValueAtTime(volume * 0.85, start + durationSec * 0.45);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + durationSec + 0.015);
    } catch {
      // ignore audio errors
    }
  }

  public playTap(): void {
    this.unlockFromGesture();
    const jitter = 0.94 + Math.random() * 0.12;
    this.playTone(620 * jitter, 1180 * jitter, 0.055, 0.035, 'square');
    this.playTone(310 * jitter, 190 * jitter, 0.045, 0.03, 'triangle', 0.015);
  }

  public playUpgrade(): void {
    this.unlockFromGesture();
    this.playTone(392, 392, 0.055, 0.045, 'square', 0);
    this.playTone(523.25, 523.25, 0.055, 0.045, 'square', 0.05);
    this.playTone(659.25, 783.99, 0.11, 0.05, 'square', 0.1);
  }

  public playUnlockFloor(): void {
    this.unlockFromGesture();
    this.playTone(261.63, 261.63, 0.075, 0.05, 'square', 0);
    this.playTone(329.63, 329.63, 0.075, 0.05, 'square', 0.07);
    this.playTone(392.0, 392.0, 0.075, 0.05, 'square', 0.14);
    this.playTone(523.25, 523.25, 0.09, 0.055, 'square', 0.21);
    this.playTone(783.99, 1046.5, 0.22, 0.06, 'triangle', 0.29);
  }

  public playClaim(): void {
    this.unlockFromGesture();
    // Classic 8-bit coin collect chime (B5 -> E6)
    this.playTone(987.77, 987.77, 0.065, 0.05, 'square', 0);
    this.playTone(1318.51, 1318.51, 0.2, 0.055, 'square', 0.06);
  }

  public playClick(): void {
    this.unlockFromGesture();
    this.playTone(520, 380, 0.032, 0.025, 'square');
  }

  public playPrestige(): void {
    this.unlockFromGesture();
    const fanfare = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
    fanfare.forEach((f, idx) => {
      this.playTone(f, f * 1.01, idx === fanfare.length - 1 ? 0.32 : 0.07, 0.05, 'square', idx * 0.065);
    });
  }
}

export const soundEngine = new GameAudioEngine();
