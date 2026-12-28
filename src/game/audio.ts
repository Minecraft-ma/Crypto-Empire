import type { GameSettings } from './types';

// Gentle warm upbeat pentatonic tycoon melody & bass (frequencies in Hz, 0 = rest)
const MELODY_NOTES = [
  523.25, 0, 659.25, 587.33, 523.25, 0, 392.0, 0,
  440.0, 0, 523.25, 587.33, 659.25, 0, 587.33, 0,
  523.25, 659.25, 783.99, 0, 659.25, 0, 587.33, 523.25,
  440.0, 0, 392.0, 440.0, 523.25, 0, 0, 0,
];

const BASS_NOTES = [
  130.81, 0, 0, 0, 130.81, 0, 146.83, 0,
  174.61, 0, 0, 0, 174.61, 0, 164.81, 0,
  196.0, 0, 0, 0, 196.0, 0, 174.61, 0,
  130.81, 0, 196.0, 0, 130.81, 0, 0, 0,
];

const ARP_NOTES = [
  261.63, 329.63, 392.0, 329.63,
  261.63, 329.63, 392.0, 329.63,
  220.0, 261.63, 329.63, 261.63,
  220.0, 261.63, 329.63, 261.63,
  196.0, 246.94, 293.66, 246.94,
  196.0, 246.94, 293.66, 246.94,
  261.63, 329.63, 392.0, 329.63,
  261.63, 329.63, 392.0, 329.63,
];

class GameAudioEngine {
  private ctx: AudioContext | null = null;
  private musicMasterGain: GainNode | null = null;
  private sequencerId: number | null = null;
  private stepIndex = 0;
  private musicStarted = false;
  private settings: Pick<GameSettings, 'sfxEnabled' | 'musicEnabled' | 'muted'> = {
    sfxEnabled: true,
    musicEnabled: true,
    muted: false,
  };

  public syncSettings(settings: Pick<GameSettings, 'sfxEnabled' | 'musicEnabled' | 'muted'>): void {
    this.settings = { ...settings };
    if (this.musicMasterGain && this.ctx) {
      const target = !settings.muted && settings.musicEnabled ? 0.14 : 0;
      this.musicMasterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.12);
    }
    if (!settings.muted && settings.musicEnabled && this.musicStarted && this.sequencerId === null) {
      this.startSequencer();
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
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
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => undefined);
    }
    if (!this.musicMasterGain && this.ctx) {
      const master = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1850;
      master.gain.value = !this.settings.muted && this.settings.musicEnabled ? 0.14 : 0;
      filter.connect(master);
      master.connect(this.ctx.destination);
      this.musicMasterGain = master;
    }
    return this.ctx;
  }

  private playMusicNote(
    freq: number,
    durationSec: number,
    volume: number,
    type: OscillatorType
  ): void {
    if (!freq || this.settings.muted || !this.settings.musicEnabled) return;
    const ctx = this.ctx;
    const dest = this.musicMasterGain;
    if (!ctx || !dest || ctx.state !== 'running') return;
    try {
      const start = ctx.currentTime + 0.01;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(volume, start + 0.018);
      env.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);
      osc.connect(env);
      env.connect(dest);
      osc.start(start);
      osc.stop(start + durationSec + 0.02);
    } catch {
      // ignore synth errors
    }
  }

  private startSequencer(): void {
    if (typeof window === 'undefined' || this.sequencerId !== null) return;
    const stepMs = 215; // ~140 BPM eighth-notes: lively, cozy pixel tycoon groove
    this.sequencerId = window.setInterval(() => {
      if (this.settings.muted || !this.settings.musicEnabled) return;
      const i = this.stepIndex % MELODY_NOTES.length;
      this.stepIndex = (this.stepIndex + 1) % MELODY_NOTES.length;

      const mel = MELODY_NOTES[i];
      if (mel > 0) this.playMusicNote(mel, 0.28, 0.26, 'triangle');

      const bass = BASS_NOTES[i];
      if (bass > 0) this.playMusicNote(bass, 0.36, 0.34, 'sine');

      const arp = ARP_NOTES[i];
      if (arp > 0) this.playMusicNote(arp, 0.14, 0.08, 'sine');
    }, stepMs);
  }

  public startAmbient(): void {
    this.musicStarted = true;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.musicMasterGain) {
      const target = !this.settings.muted && this.settings.musicEnabled ? 0.14 : 0;
      this.musicMasterGain.gain.setTargetAtTime(target, ctx.currentTime, 0.12);
    }
    this.startSequencer();
  }

  public unlockFromGesture(): void {
    if (!this.musicStarted) return;
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => undefined);
    }
    if (this.sequencerId === null) {
      this.startSequencer();
    }
  }

  private playTone(
    freq: number,
    endFreq: number,
    durationSec: number,
    volume: number,
    type: OscillatorType = 'sine',
    delaySec = 0
  ): void {
    if (this.settings.muted || !this.settings.sfxEnabled) return;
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
      gain.gain.linearRampToValueAtTime(volume, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + durationSec + 0.02);
    } catch {
      // ignore audio errors
    }
  }

  public playTap(): void {
    this.unlockFromGesture();
    const jitter = 0.92 + Math.random() * 0.16;
    this.playTone(540 * jitter, 760 * jitter, 0.08, 0.045, 'triangle');
  }

  public playUpgrade(): void {
    this.unlockFromGesture();
    this.playTone(440, 554, 0.09, 0.06, 'triangle', 0);
    this.playTone(659, 659, 0.14, 0.055, 'triangle', 0.065);
  }

  public playUnlockFloor(): void {
    this.unlockFromGesture();
    this.playTone(330, 330, 0.12, 0.065, 'triangle', 0);
    this.playTone(440, 440, 0.12, 0.065, 'triangle', 0.08);
    this.playTone(554, 554, 0.14, 0.065, 'triangle', 0.16);
    this.playTone(659, 659, 0.24, 0.075, 'sine', 0.24);
  }

  public playClaim(): void {
    this.unlockFromGesture();
    this.playTone(587, 880, 0.12, 0.06, 'sine', 0);
    this.playTone(880, 1174, 0.18, 0.065, 'sine', 0.08);
  }

  public playClick(): void {
    this.unlockFromGesture();
    this.playTone(320, 260, 0.045, 0.025, 'square');
  }

  public playPrestige(): void {
    this.unlockFromGesture();
    this.playTone(261.6, 261.6, 0.18, 0.07, 'triangle', 0);
    this.playTone(329.6, 329.6, 0.18, 0.07, 'triangle', 0.1);
    this.playTone(392.0, 392.0, 0.22, 0.07, 'triangle', 0.2);
    this.playTone(523.2, 523.2, 0.36, 0.08, 'sine', 0.3);
  }
}

export const soundEngine = new GameAudioEngine();
