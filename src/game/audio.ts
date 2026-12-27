import type { GameSettings } from './types';

class GameAudioEngine {
  private ctx: AudioContext | null = null;
  private ambientGain: GainNode | null = null;
  private ambientOsc: OscillatorNode | null = null;
  private settings: Pick<GameSettings, 'sfxEnabled' | 'musicEnabled' | 'muted'> = {
    sfxEnabled: true,
    musicEnabled: true,
    muted: false,
  };

  public syncSettings(settings: Pick<GameSettings, 'sfxEnabled' | 'musicEnabled' | 'muted'>): void {
    this.settings = { ...settings };
    if (this.ambientGain && this.ctx) {
      const target = !settings.muted && settings.musicEnabled ? 0.025 : 0;
      this.ambientGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.15);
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
    return this.ctx;
  }

  public startAmbient(): void {
    const ctx = this.ensureContext();
    if (!ctx || this.ambientOsc) return;
    try {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = 62;
      filter.type = 'lowpass';
      filter.frequency.value = 180;
      gain.gain.value = !this.settings.muted && this.settings.musicEnabled ? 0.022 : 0;

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start();

      this.ambientOsc = osc;
      this.ambientGain = gain;
    } catch {
      // ignore autoplay blocks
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
    const jitter = 0.92 + Math.random() * 0.16;
    this.playTone(540 * jitter, 760 * jitter, 0.08, 0.045, 'triangle');
  }

  public playUpgrade(): void {
    this.playTone(440, 554, 0.09, 0.06, 'triangle', 0);
    this.playTone(659, 659, 0.14, 0.055, 'triangle', 0.065);
  }

  public playUnlockFloor(): void {
    this.playTone(330, 330, 0.12, 0.065, 'triangle', 0);
    this.playTone(440, 440, 0.12, 0.065, 'triangle', 0.08);
    this.playTone(554, 554, 0.14, 0.065, 'triangle', 0.16);
    this.playTone(659, 659, 0.24, 0.075, 'sine', 0.24);
  }

  public playClaim(): void {
    this.playTone(587, 880, 0.12, 0.06, 'sine', 0);
    this.playTone(880, 1174, 0.18, 0.065, 'sine', 0.08);
  }

  public playClick(): void {
    this.playTone(320, 260, 0.045, 0.025, 'square');
  }

  public playPrestige(): void {
    this.playTone(261.6, 261.6, 0.18, 0.07, 'triangle', 0);
    this.playTone(329.6, 329.6, 0.18, 0.07, 'triangle', 0.1);
    this.playTone(392.0, 392.0, 0.22, 0.07, 'triangle', 0.2);
    this.playTone(523.2, 523.2, 0.36, 0.08, 'sine', 0.3);
  }
}

export const soundEngine = new GameAudioEngine();
