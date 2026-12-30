import type { GameSettings } from './types';
import {
  buildSongSchedule,
  EIGHTH_SEC,
  SWING_RATIO,
  TOTAL_STEPS,
  type ChordEvent,
  type DrumHit,
  type MusicNoteEvent,
} from './musicScore';

const SONG = buildSongSchedule();
const MUSIC_VOLUME = 0.22;
const LOOKAHEAD_SEC = 0.14;
const SCHEDULER_INTERVAL_MS = 28;

/**
 * Generates an authentic NES / GameBoy Advance band-limited pulse PeriodicWave
 * with selectable duty cycle (e.g. 0.25 = warm woody retro lead, 0.125 = crisp counter-melody).
 */
function createPulseWave(ctx: AudioContext, duty: number, harmonics = 14): PeriodicWave | null {
  try {
    const real = new Float32Array(harmonics + 1);
    const imag = new Float32Array(harmonics + 1);
    for (let k = 1; k <= harmonics; k++) {
      // Gentle rolloff mimics analog DAC warmth so notes never buzz harshly
      const rolloff = 1 / (1 + k * k * 0.032);
      imag[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty) * rolloff;
    }
    return ctx.createPeriodicWave(real, imag, { disableNormalization: false });
  } catch {
    return null;
  }
}

class GameAudioEngine {
  private ctx: AudioContext | null = null;
  private musicMasterGain: GainNode | null = null;
  private musicDryBus: BiquadFilterNode | null = null;
  private echoSendGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private pulse25Wave: PeriodicWave | null = null;
  private pulse125Wave: PeriodicWave | null = null;
  private schedulerId: number | null = null;
  private nextNoteTime = 0;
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
      this.musicMasterGain.gain.setTargetAtTime(MUSIC_VOLUME, ctx.currentTime, 0.08);
    }
    this.startSequencer();
  }

  private stopSequencer(): void {
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
  }

  public syncSettings(settings: Pick<GameSettings, 'sfxEnabled' | 'musicEnabled' | 'muted'>): void {
    this.settings = { ...settings };
    if (settings.muted || !settings.musicEnabled) {
      this.stopSequencer();
      if (this.musicMasterGain && this.ctx) {
        this.musicMasterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      }
      return;
    }
    if (this.musicMasterGain && this.ctx && !this.isAppInBackground) {
      this.musicMasterGain.gain.setTargetAtTime(MUSIC_VOLUME, this.ctx.currentTime, 0.08);
    }
    if (this.musicStarted && !this.isAppInBackground && this.schedulerId === null) {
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
      const ctx = this.ctx;
      const master = ctx.createGain();
      master.gain.value = !this.settings.muted && this.settings.musicEnabled ? MUSIC_VOLUME : 0;

      // Gentle mastering compressor glues drums, bass & lead smoothly
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 18;
      comp.ratio.value = 3;
      comp.attack.value = 0.008;
      comp.release.value = 0.14;

      // Warm console DAC lowpass filter (removes brittle high-end buzz)
      const dryBus = ctx.createBiquadFilter();
      dryBus.type = 'lowpass';
      dryBus.frequency.value = 3400;
      dryBus.Q.value = 0.55;

      // Subtle SNES-style warm dotted-8th slapback echo
      const echoSend = ctx.createGain();
      echoSend.gain.value = 0.2;
      const delay = ctx.createDelay(1.0);
      delay.delayTime.value = EIGHTH_SEC * 1.5;
      const echoLp = ctx.createBiquadFilter();
      echoLp.type = 'lowpass';
      echoLp.frequency.value = 1750;
      const feedback = ctx.createGain();
      feedback.gain.value = 0.24;

      dryBus.connect(comp);
      echoSend.connect(delay);
      delay.connect(echoLp);
      echoLp.connect(feedback);
      feedback.connect(delay);
      echoLp.connect(comp);
      comp.connect(master);
      master.connect(ctx.destination);

      this.musicMasterGain = master;
      this.musicDryBus = dryBus;
      this.echoSendGain = echoSend;
      this.pulse25Wave = createPulseWave(ctx, 0.25, 14);
      this.pulse125Wave = createPulseWave(ctx, 0.125, 16);
    }

    if (!this.noiseBuffer && this.ctx) {
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 0.25);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      // Warm LFSR-like white/pink blend for punchy acoustic-retro percussion
      let last = 0;
      for (let i = 0; i < length; i++) {
        const w = Math.random() * 2 - 1;
        last = last * 0.35 + w * 0.65;
        data[i] = i % 2 === 0 ? last : data[Math.max(0, i - 1)];
      }
      this.noiseBuffer = buffer;
    }

    return this.ctx;
  }

  /**
   * Warm expressive singing lead voice: 25% pulse wave + subtle filter pluck +
   * delayed vibrato on sustained notes + light SNES echo send.
   */
  private scheduleLead(ev: MusicNoteEvent, time: number, isCounter = false): void {
    const ctx = this.ctx;
    const bus = this.musicDryBus;
    if (!ctx || !bus || !this.echoSendGain) return;

    const durSec = Math.max(0.06, ev.dur * EIGHTH_SEC * 0.92);
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const env = ctx.createGain();

    const wave = isCounter ? this.pulse125Wave : this.pulse25Wave;
    if (wave) {
      osc.setPeriodicWave(wave);
    } else {
      osc.type = isCounter ? 'triangle' : 'square';
    }

    // Slight humanized micro-pitch warmth
    const microDetune = isCounter ? 4 : -2;
    osc.detune.setValueAtTime(microDetune, time);
    osc.frequency.setValueAtTime(ev.freq, time);
    if (ev.slideTo) {
      osc.frequency.setValueAtTime(ev.freq, time + durSec * 0.35);
      osc.frequency.exponentialRampToValueAtTime(ev.slideTo, time + durSec);
    }

    // Subtle expressive vibrato that blooms only on longer held lead notes
    let lfo: OscillatorNode | null = null;
    if (!isCounter && ev.dur >= 1.9) {
      lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 5.4;
      lfoGain.gain.setValueAtTime(0.0001, time);
      lfoGain.gain.setValueAtTime(0.0001, time + 0.14);
      lfoGain.gain.linearRampToValueAtTime(6.5, time + Math.min(durSec * 0.7, 0.34));
      lfo.connect(lfoGain);
      lfoGain.connect(osc.detune);
      lfo.start(time);
      lfo.stop(time + durSec + 0.05);
    }

    // Dynamic filter envelope gives soft plucked articulation instead of flat buzz
    lp.type = 'lowpass';
    const peakCut = isCounter ? 1850 : 2800 + ev.vel * 1100;
    const sustainCut = isCounter ? 1050 : 1450 + ev.vel * 450;
    lp.frequency.setValueAtTime(peakCut, time);
    lp.frequency.exponentialRampToValueAtTime(sustainCut, time + Math.min(durSec * 0.5, 0.18));

    const peakGain = (isCounter ? 0.085 : 0.2) * ev.vel;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + 0.012);
    env.gain.exponentialRampToValueAtTime(peakGain * 0.68, time + Math.min(durSec * 0.42, 0.14));
    env.gain.setValueAtTime(peakGain * 0.62, Math.max(time + 0.02, time + durSec * 0.78));
    env.gain.exponentialRampToValueAtTime(0.0001, time + durSec + 0.035);

    osc.connect(lp);
    lp.connect(env);
    env.connect(bus);
    env.connect(this.echoSendGain);
    osc.start(time);
    osc.stop(time + durSec + 0.06);
  }

  /** Warm electric-bass / SNES synth bass (deep round fundamental + gentle harmonic pluck). */
  private scheduleBass(ev: MusicNoteEvent, time: number): void {
    const ctx = this.ctx;
    const bus = this.musicDryBus;
    if (!ctx || !bus) return;

    const durSec = Math.max(0.08, ev.dur * EIGHTH_SEC * 0.9);
    const sub = ctx.createOscillator();
    const pluck = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const env = ctx.createGain();
    const pluckGain = ctx.createGain();

    sub.type = 'triangle';
    pluck.type = 'sawtooth';
    sub.frequency.setValueAtTime(ev.freq, time);
    pluck.frequency.setValueAtTime(ev.freq * 2, time);

    if (ev.slideTo) {
      sub.frequency.setValueAtTime(ev.freq, time + durSec * 0.25);
      sub.frequency.exponentialRampToValueAtTime(ev.slideTo, time + durSec);
      pluck.frequency.setValueAtTime(ev.freq * 2, time + durSec * 0.25);
      pluck.frequency.exponentialRampToValueAtTime(ev.slideTo * 2, time + durSec);
    }

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(760 + ev.vel * 280, time);
    lp.frequency.exponentialRampToValueAtTime(240, time + Math.min(durSec, 0.22));
    lp.Q.value = 1.1;

    const peak = 0.34 * ev.vel;
    pluckGain.gain.value = 0.14;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + 0.009);
    env.gain.exponentialRampToValueAtTime(peak * 0.72, time + 0.08);
    env.gain.exponentialRampToValueAtTime(0.0001, time + durSec + 0.025);

    sub.connect(env);
    pluck.connect(pluckGain);
    pluckGain.connect(lp);
    lp.connect(env);
    env.connect(bus);

    sub.start(time);
    pluck.start(time);
    sub.stop(time + durSec + 0.05);
    pluck.stop(time + durSec + 0.05);
  }

  /** Lush soft vintage electric-piano / pad chord voicing (no robotic arpeggios!). */
  private scheduleChord(ev: ChordEvent, time: number): void {
    const ctx = this.ctx;
    const bus = this.musicDryBus;
    if (!ctx || !bus) return;

    const durSec = Math.max(0.14, ev.dur * EIGHTH_SEC * 0.96);
    const lp = ctx.createBiquadFilter();
    const env = ctx.createGain();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1450, time);
    lp.frequency.exponentialRampToValueAtTime(720, time + durSec);

    const perNoteGain = (0.14 * ev.vel) / Math.max(1, Math.sqrt(ev.notes.length));
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(perNoteGain, time + 0.025);
    env.gain.exponentialRampToValueAtTime(perNoteGain * 0.65, time + durSec * 0.5);
    env.gain.exponentialRampToValueAtTime(0.0001, time + durSec + 0.08);

    lp.connect(env);
    env.connect(bus);
    if (this.echoSendGain) {
      env.connect(this.echoSendGain);
    }

    ev.notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, time);
      osc.detune.setValueAtTime((idx - 1.5) * 3.5, time); // lush micro-chorus spread
      // Subtle human strum offset (~8ms across chord tones)
      const strum = time + idx * 0.008;
      osc.connect(lp);
      osc.start(strum);
      osc.stop(strum + durSec + 0.12);
    });
  }

  /** Punchy layered retro drum kit (kick + click, dual-layer snare, closed/open hats, toms). */
  private scheduleDrum(hit: DrumHit, stepTime: number): void {
    const ctx = this.ctx;
    const bus = this.musicDryBus;
    if (!ctx || !bus) return;

    const time = stepTime + (hit.sub ? hit.sub * EIGHTH_SEC : 0);
    const v = hit.vel;

    if (hit.kind === 'kick' || hit.kind === 'kickSoft') {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      const startHz = hit.kind === 'kick' ? 148 : 128;
      osc.frequency.setValueAtTime(startHz, time);
      osc.frequency.exponentialRampToValueAtTime(46, time + 0.085);
      env.gain.setValueAtTime(0.42 * v, time);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);
      osc.connect(env);
      env.connect(bus);
      osc.start(time);
      osc.stop(time + 0.15);
    } else if (hit.kind === 'snare' || hit.kind === 'snareGhost') {
      // Pitched body tone gives real acoustic snare knock
      const body = ctx.createOscillator();
      const bodyEnv = ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(hit.kind === 'snare' ? 205 : 230, time);
      body.frequency.exponentialRampToValueAtTime(118, time + 0.07);
      bodyEnv.gain.setValueAtTime(0.22 * v, time);
      bodyEnv.gain.exponentialRampToValueAtTime(0.0001, time + 0.08);
      body.connect(bodyEnv);
      bodyEnv.connect(bus);
      body.start(time);
      body.stop(time + 0.09);

      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = hit.kind === 'snare' ? 2100 : 2500;
        bp.Q.value = 0.85;
        const nEnv = ctx.createGain();
        const dur = hit.kind === 'snare' ? 0.12 : 0.055;
        nEnv.gain.setValueAtTime(0.2 * v, time);
        nEnv.gain.exponentialRampToValueAtTime(0.0001, time + dur);
        src.connect(bp);
        bp.connect(nEnv);
        nEnv.connect(bus);
        src.start(time);
        src.stop(time + dur + 0.02);
      }
    } else if ((hit.kind === 'hat' || hit.kind === 'hatOpen') && this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = hit.kind === 'hatOpen' ? 4800 : 6200;
      const env = ctx.createGain();
      const dur = hit.kind === 'hatOpen' ? 0.17 : 0.042;
      env.gain.setValueAtTime(0.11 * v, time);
      env.gain.exponentialRampToValueAtTime(0.0001, time + dur);
      src.connect(hp);
      hp.connect(env);
      env.connect(bus);
      src.start(time);
      src.stop(time + dur + 0.02);
    } else if (hit.kind === 'tomHi' || hit.kind === 'tomLo') {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'triangle';
      const f0 = hit.kind === 'tomHi' ? 245 : 165;
      osc.frequency.setValueAtTime(f0, time);
      osc.frequency.exponentialRampToValueAtTime(f0 * 0.56, time + 0.12);
      env.gain.setValueAtTime(0.26 * v, time);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 0.15);
      osc.connect(env);
      env.connect(bus);
      osc.start(time);
      osc.stop(time + 0.16);
    }
  }

  private scheduleStep(idx: number, baseTime: number): void {
    // Subtle retro bounce swing on odd eighth-note offbeats
    const swingOffset = idx % 2 === 1 ? EIGHTH_SEC * SWING_RATIO : 0;
    const t = baseTime + swingOffset;

    const lead = SONG.lead[idx];
    if (lead) this.scheduleLead(lead, t, false);

    const counter = SONG.counter[idx];
    if (counter) this.scheduleLead(counter, t, true);

    const bass = SONG.bass[idx];
    if (bass) this.scheduleBass(bass, t);

    const chord = SONG.chords[idx];
    if (chord) this.scheduleChord(chord, t);

    const hits = SONG.drums[idx];
    for (const h of hits) {
      this.scheduleDrum(h, t);
    }
  }

  /** Precision Web Audio lookahead scheduler — zero setInterval jitter! */
  private startSequencer(): void {
    if (typeof window === 'undefined' || this.schedulerId !== null || this.isAppInBackground) {
      return;
    }
    const ctx = this.ctx;
    if (!ctx) return;

    this.nextNoteTime = Math.max(ctx.currentTime + 0.05, this.nextNoteTime);

    this.schedulerId = window.setInterval(() => {
      if (this.isAppInBackground || (typeof document !== 'undefined' && document.hidden)) {
        this.pauseForBackground();
        return;
      }
      if (!this.ctx || this.settings.muted || !this.settings.musicEnabled) return;
      if (this.ctx.state !== 'running') return;

      // Recover cleanly after tab stalls or device sleep
      if (this.nextNoteTime < this.ctx.currentTime - 0.25) {
        this.nextNoteTime = this.ctx.currentTime + 0.05;
      }

      while (this.nextNoteTime < this.ctx.currentTime + LOOKAHEAD_SEC) {
        this.scheduleStep(this.stepIndex, this.nextNoteTime);
        this.stepIndex = (this.stepIndex + 1) % TOTAL_STEPS;
        this.nextNoteTime += EIGHTH_SEC;
      }
    }, SCHEDULER_INTERVAL_MS);
  }

  public startAmbient(): void {
    this.musicStarted = true;
    if (this.isAppInBackground || (typeof document !== 'undefined' && document.hidden)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.musicMasterGain) {
      const target = !this.settings.muted && this.settings.musicEnabled ? MUSIC_VOLUME : 0;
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
    if (!this.settings.muted && this.settings.musicEnabled && this.schedulerId === null) {
      this.startSequencer();
    }
  }

  private playTone(
    freq: number,
    endFreq: number,
    durationSec: number,
    volume: number,
    type: OscillatorType = 'triangle',
    delaySec = 0
  ): void {
    if (this.isAppInBackground || this.settings.muted || !this.settings.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const start = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), start + durationSec);
      }
      lp.type = 'lowpass';
      lp.frequency.value = 3200;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(volume, start + 0.006);
      gain.gain.setValueAtTime(volume * 0.85, start + durationSec * 0.45);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);
      osc.connect(lp);
      lp.connect(gain);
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
    this.playTone(580 * jitter, 1080 * jitter, 0.055, 0.04, 'triangle');
    this.playTone(290 * jitter, 180 * jitter, 0.045, 0.03, 'sine', 0.012);
  }

  public playUpgrade(): void {
    this.unlockFromGesture();
    this.playTone(349.23, 349.23, 0.055, 0.05, 'triangle', 0);
    this.playTone(440.0, 440.0, 0.055, 0.05, 'triangle', 0.05);
    this.playTone(523.25, 698.46, 0.12, 0.055, 'triangle', 0.1);
  }

  public playUnlockFloor(): void {
    this.unlockFromGesture();
    this.playTone(293.66, 293.66, 0.075, 0.05, 'triangle', 0);
    this.playTone(349.23, 349.23, 0.075, 0.05, 'triangle', 0.07);
    this.playTone(440.0, 440.0, 0.075, 0.05, 'triangle', 0.14);
    this.playTone(523.25, 523.25, 0.09, 0.055, 'triangle', 0.21);
    this.playTone(698.46, 880.0, 0.24, 0.06, 'triangle', 0.29);
  }

  public playClaim(): void {
    this.unlockFromGesture();
    // Warm F-major coin chime (C5 -> F5)
    this.playTone(1046.5, 1046.5, 0.065, 0.048, 'triangle', 0);
    this.playTone(1396.91, 1396.91, 0.22, 0.055, 'triangle', 0.06);
  }

  public playClick(): void {
    this.unlockFromGesture();
    this.playTone(500, 360, 0.032, 0.025, 'triangle');
  }

  public playPrestige(): void {
    this.unlockFromGesture();
    const fanfare = [349.23, 440.0, 523.25, 659.25, 698.46, 880.0, 1046.5];
    fanfare.forEach((f, idx) => {
      this.playTone(f, f * 1.01, idx === fanfare.length - 1 ? 0.36 : 0.075, 0.05, 'triangle', idx * 0.065);
    });
  }
}

export const soundEngine = new GameAudioEngine();
