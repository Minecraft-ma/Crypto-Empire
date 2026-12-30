export interface MusicNoteEvent {
  /** Frequency in Hz */
  freq: number;
  /** Duration in eighth-note steps (1 = eighth, 2 = quarter, 4 = half) */
  dur: number;
  /** Normalized note velocity 0..1 */
  vel: number;
  /** Optional pitch slide target in Hz for expressive bass/lead glides */
  slideTo?: number;
}

export interface ChordEvent {
  /** Chord voicing frequencies in Hz */
  notes: number[];
  /** Duration in eighth-note steps */
  dur: number;
  /** Velocity 0..1 */
  vel: number;
}

export type DrumKind = 'kick' | 'kickSoft' | 'snare' | 'snareGhost' | 'hat' | 'hatOpen' | 'tomHi' | 'tomLo';

export interface DrumHit {
  kind: DrumKind;
  vel: number;
  /** Optional fractional offset within the step (0..1) for 16th-note fills */
  sub?: number;
}

// 12-TET pitch table for F major / D minor (warm, rich register for phone & desktop speakers)
export const N = {
  // Bass
  D2: 73.42,
  E2: 82.41,
  F2: 87.31,
  G2: 98.0,
  A2: 110.0,
  Bb2: 116.54,
  C3: 130.81,
  Cs3: 138.59,
  D3: 146.83,
  E3: 164.81,
  F3: 174.61,
  G3: 196.0,
  A3: 220.0,
  Bb3: 233.08,
  // Chords / mid
  C4: 261.63,
  Cs4: 277.18,
  D4: 293.66,
  Eb4: 311.13,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  Bb4: 466.16,
  // Singing lead
  C5: 523.25,
  Cs5: 554.37,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880.0,
} as const;

export const SONG_BPM = 118;
export const STEPS_PER_BAR = 8; // eighth-note steps
export const TOTAL_BARS = 16;
export const TOTAL_STEPS = STEPS_PER_BAR * TOTAL_BARS; // 128 steps (~32.5s full seamless loop)
export const EIGHTH_SEC = 60 / SONG_BPM / 2;
/** Gentle retro shuffle swing applied to odd eighth-note offbeats (fraction of an eighth note) */
export const SWING_RATIO = 0.085;

const n = (freq: number, dur: number, vel: number, slideTo?: number): MusicNoteEvent => ({
  freq,
  dur,
  vel,
  ...(slideTo !== undefined ? { slideTo } : {}),
});

const c = (notes: number[], dur: number, vel: number): ChordEvent => ({ notes, dur, vel });

/**
 * 16-bar warm 16-bit SNES/GBA tycoon soundtrack in F Major / D Minor:
 * - Section A (bars 0..7): "Gold Vein Groove" (Bbmaj7 - C7 - Am7 - Dm7 - Gm7 - C9 - Fmaj7 - F7)
 * - Section B (bars 8..15): "Crystal Shaft" (Dm9 - Gm7 - C7 - Fmaj7 - Bbmaj7 - A7 - Dm7/Gm7 - C7)
 */
export function buildSongSchedule() {
  const lead: (MusicNoteEvent | null)[] = new Array(TOTAL_STEPS).fill(null);
  const counter: (MusicNoteEvent | null)[] = new Array(TOTAL_STEPS).fill(null);
  const bass: (MusicNoteEvent | null)[] = new Array(TOTAL_STEPS).fill(null);
  const chords: (ChordEvent | null)[] = new Array(TOTAL_STEPS).fill(null);
  const drums: DrumHit[][] = Array.from({ length: TOTAL_STEPS }, () => []);

  const putLead = (bar: number, step: number, ev: MusicNoteEvent) => {
    lead[bar * STEPS_PER_BAR + step] = ev;
  };
  const putCounter = (bar: number, step: number, ev: MusicNoteEvent) => {
    counter[bar * STEPS_PER_BAR + step] = ev;
  };
  const putBass = (bar: number, step: number, ev: MusicNoteEvent) => {
    bass[bar * STEPS_PER_BAR + step] = ev;
  };
  const putChord = (bar: number, step: number, ev: ChordEvent) => {
    chords[bar * STEPS_PER_BAR + step] = ev;
  };
  const hit = (bar: number, step: number, kind: DrumKind, vel: number, sub = 0) => {
    drums[bar * STEPS_PER_BAR + step].push({ kind, vel, ...(sub ? { sub } : {}) });
  };

  // ---------------- SECTION A: LEAD MELODY ----------------
  // Bar 0: Bbmaj7 (warm breathing opener)
  putLead(0, 0, n(N.A4, 2, 0.85));
  putLead(0, 3, n(N.G4, 1, 0.68));
  putLead(0, 4, n(N.F4, 1, 0.74));
  putLead(0, 5, n(N.D4, 2, 0.8));
  putLead(0, 7, n(N.F4, 1, 0.65));

  // Bar 1: C7
  putLead(1, 0, n(N.G4, 3, 0.86));
  putLead(1, 4, n(N.A4, 1, 0.72));
  putLead(1, 5, n(N.G4, 1.8, 0.78));
  putLead(1, 7, n(N.E4, 1, 0.66));

  // Bar 2: Am7 (nostalgic lift)
  putLead(2, 0, n(N.C5, 2.2, 0.9));
  putLead(2, 3, n(N.A4, 1, 0.72));
  putLead(2, 4, n(N.G4, 1, 0.75));
  putLead(2, 5, n(N.E4, 2, 0.78));
  putLead(2, 7, n(N.G4, 1, 0.68));

  // Bar 3: Dm7 (clean repose)
  putLead(3, 0, n(N.F4, 2.8, 0.84));
  putLead(3, 3, n(N.E4, 1, 0.68));
  putLead(3, 4, n(N.D4, 3, 0.82));

  // Bar 4: Gm7 (climbing hook)
  putLead(4, 0, n(N.Bb4, 2, 0.86));
  putLead(4, 2, n(N.A4, 1, 0.72));
  putLead(4, 3, n(N.G4, 1, 0.74));
  putLead(4, 4, n(N.D4, 2, 0.78));
  putLead(4, 6, n(N.G4, 1, 0.74));
  putLead(4, 7, n(N.A4, 1, 0.78));

  // Bar 5: C9 (lush 9th phrasing)
  putLead(5, 0, n(N.D5, 2.8, 0.92));
  putLead(5, 3, n(N.C5, 1, 0.78));
  putLead(5, 4, n(N.Bb4, 1, 0.76));
  putLead(5, 5, n(N.A4, 1, 0.72));
  putLead(5, 6, n(N.G4, 2, 0.8));

  // Bar 6: Fmaj7 (sweet resolution)
  putLead(6, 0, n(N.A4, 3.6, 0.88));
  putLead(6, 4, n(N.G4, 1, 0.72));
  putLead(6, 5, n(N.F4, 1, 0.75));
  putLead(6, 6, n(N.E4, 1, 0.7));
  putLead(6, 7, n(N.G4, 1, 0.74));

  // Bar 7: F7 (pickup run into Section B)
  putLead(7, 0, n(N.F4, 2.8, 0.84));
  putLead(7, 4, n(N.C4, 1, 0.65));
  putLead(7, 5, n(N.D4, 1, 0.7));
  putLead(7, 6, n(N.E4, 1, 0.76));
  putLead(7, 7, n(N.F4, 1, 0.82, N.G4));

  // ---------------- SECTION B: LEAD MELODY ----------------
  // Bar 8: Dm9 (sparkling E5 over Dm!)
  putLead(8, 0, n(N.E5, 2, 0.92));
  putLead(8, 2, n(N.D5, 1, 0.76));
  putLead(8, 3, n(N.C5, 1, 0.74));
  putLead(8, 4, n(N.A4, 2.4, 0.84));
  putLead(8, 7, n(N.D5, 1, 0.75));

  // Bar 9: Gm7
  putLead(9, 0, n(N.F5, 2, 0.94));
  putLead(9, 2, n(N.D5, 1, 0.76));
  putLead(9, 3, n(N.Bb4, 1, 0.72));
  putLead(9, 4, n(N.D5, 2, 0.84));
  putLead(9, 6, n(N.C5, 1, 0.76));
  putLead(9, 7, n(N.Bb4, 1, 0.72));

  // Bar 10: C7
  putLead(10, 0, n(N.E5, 2.8, 0.9));
  putLead(10, 3, n(N.D5, 1, 0.76));
  putLead(10, 4, n(N.C5, 2, 0.82));
  putLead(10, 6, n(N.A4, 1, 0.72));
  putLead(10, 7, n(N.G4, 1, 0.7));

  // Bar 11: Fmaj7 (soaring climb)
  putLead(11, 0, n(N.A4, 3.6, 0.86));
  putLead(11, 4, n(N.C5, 2, 0.82));
  putLead(11, 6, n(N.D5, 1, 0.84));
  putLead(11, 7, n(N.E5, 1, 0.88));

  // Bar 12: Bbmaj7 (climax!)
  putLead(12, 0, n(N.F5, 2.8, 0.96));
  putLead(12, 3, n(N.E5, 1, 0.82));
  putLead(12, 4, n(N.D5, 2, 0.86));
  putLead(12, 6, n(N.C5, 1, 0.78));
  putLead(12, 7, n(N.D5, 1, 0.8));

  // Bar 13: A7 (classic JRPG chromatic lift on C#5!)
  putLead(13, 0, n(N.Cs5, 2.8, 0.94));
  putLead(13, 3, n(N.A4, 1, 0.74));
  putLead(13, 4, n(N.G4, 1, 0.7));
  putLead(13, 5, n(N.A4, 1, 0.76));
  putLead(13, 6, n(N.Cs5, 1, 0.82));
  putLead(13, 7, n(N.E5, 1, 0.88));

  // Bar 14: Dm7 -> Gm7
  putLead(14, 0, n(N.D5, 2, 0.88));
  putLead(14, 3, n(N.C5, 1, 0.74));
  putLead(14, 4, n(N.Bb4, 1, 0.76));
  putLead(14, 5, n(N.A4, 1.8, 0.78));
  putLead(14, 7, n(N.G4, 1, 0.7));

  // Bar 15: C7 (warm turnaround breathing back to bar 0)
  putLead(15, 0, n(N.G4, 2, 0.82));
  putLead(15, 2, n(N.A4, 1, 0.74));
  putLead(15, 3, n(N.Bb4, 1, 0.76));
  putLead(15, 4, n(N.C5, 2.6, 0.86));

  // ---------------- SUBTLE HARMONY / COUNTER-MELODY ----------------
  // Only pops in tastefully in Section B & end of Section A to give real musical evolution
  putCounter(4, 0, n(N.D4, 2, 0.5));
  putCounter(5, 0, n(N.E4, 2, 0.5));
  putCounter(6, 0, n(N.C5, 3, 0.45));
  putCounter(8, 0, n(N.A4, 2, 0.48));
  putCounter(8, 4, n(N.F4, 2, 0.45));
  putCounter(9, 0, n(N.Bb4, 2, 0.48));
  putCounter(10, 0, n(N.G4, 2.5, 0.46));
  putCounter(11, 0, n(N.E4, 3, 0.44));
  putCounter(12, 0, n(N.A4, 2.5, 0.5));
  putCounter(13, 0, n(N.G4, 2.5, 0.48));
  putCounter(14, 0, n(N.F4, 2, 0.46));
  putCounter(14, 4, n(N.D4, 2, 0.44));
  putCounter(15, 4, n(N.E4, 2.5, 0.48));

  // ---------------- FUNKY SYNCOPATED BASSLINE ----------------
  const bassBars: [number, MusicNoteEvent][][] = [
    // 0: Bbmaj7
    [[0, n(N.Bb2, 2.4, 0.9)], [3, n(N.F3, 0.9, 0.65)], [4, n(N.Bb2, 1.5, 0.82)], [6, n(N.D3, 0.9, 0.7)], [7, n(N.C3, 0.9, 0.68)]],
    // 1: C7
    [[0, n(N.C3, 2.4, 0.9)], [3, n(N.G3, 0.9, 0.65)], [4, n(N.C3, 1.5, 0.82)], [6, n(N.G2, 0.9, 0.74)], [7, n(N.A2, 0.9, 0.7)]],
    // 2: Am7
    [[0, n(N.A2, 2.4, 0.9)], [3, n(N.E3, 0.9, 0.65)], [4, n(N.A2, 1.5, 0.82)], [6, n(N.E3, 0.9, 0.68)], [7, n(N.G3, 0.8, 0.62)]],
    // 3: Dm7
    [[0, n(N.D3, 2.4, 0.9)], [3, n(N.A2, 0.9, 0.68)], [4, n(N.D3, 1.5, 0.82)], [6, n(N.C3, 0.9, 0.72)], [7, n(N.A2, 0.9, 0.68)]],
    // 4: Gm7
    [[0, n(N.G2, 2.4, 0.92)], [3, n(N.D3, 0.9, 0.66)], [4, n(N.G2, 1.5, 0.84)], [6, n(N.Bb2, 0.9, 0.74)], [7, n(N.C3, 0.9, 0.72)]],
    // 5: C9
    [[0, n(N.C3, 2.4, 0.9)], [3, n(N.G2, 0.9, 0.68)], [4, n(N.C3, 1.5, 0.82)], [6, n(N.E3, 0.9, 0.72)], [7, n(N.G3, 0.8, 0.66)]],
    // 6: Fmaj7
    [[0, n(N.F2, 2.6, 0.94)], [3, n(N.C3, 0.9, 0.68)], [4, n(N.F2, 1.6, 0.84)], [6, n(N.A2, 0.9, 0.72)], [7, n(N.C3, 0.9, 0.7)]],
    // 7: F7 pickup -> Dm9
    [[0, n(N.F2, 2.2, 0.9)], [3, n(N.F3, 0.8, 0.62)], [4, n(N.F2, 1.2, 0.82)], [6, n(N.E2, 0.9, 0.78)], [7, n(N.D2, 0.9, 0.78)]],
    // 8: Dm9
    [[0, n(N.D3, 2.4, 0.92)], [3, n(N.A3, 0.8, 0.62)], [4, n(N.D3, 1.5, 0.84)], [6, n(N.F3, 0.9, 0.68)], [7, n(N.E3, 0.9, 0.68)]],
    // 9: Gm7
    [[0, n(N.G2, 2.4, 0.94)], [3, n(N.D3, 0.9, 0.66)], [4, n(N.G2, 1.5, 0.84)], [6, n(N.A2, 0.9, 0.72)], [7, n(N.Bb2, 0.9, 0.74)]],
    // 10: C7
    [[0, n(N.C3, 2.4, 0.9)], [3, n(N.G3, 0.9, 0.64)], [4, n(N.C3, 1.5, 0.82)], [6, n(N.E3, 0.9, 0.72)], [7, n(N.D3, 0.9, 0.7)]],
    // 11: Fmaj7
    [[0, n(N.F2, 2.4, 0.94)], [3, n(N.C3, 0.9, 0.68)], [4, n(N.F2, 1.5, 0.84)], [6, n(N.G2, 0.9, 0.72)], [7, n(N.A2, 0.9, 0.74)]],
    // 12: Bbmaj7
    [[0, n(N.Bb2, 2.4, 0.92)], [3, n(N.F3, 0.9, 0.66)], [4, n(N.Bb2, 1.5, 0.84)], [6, n(N.A2, 0.9, 0.72)], [7, n(N.G2, 0.9, 0.74)]],
    // 13: A7 (walk up tension!)
    [[0, n(N.A2, 2.4, 0.92)], [3, n(N.E3, 0.9, 0.66)], [4, n(N.A2, 1.4, 0.84)], [6, n(N.Cs3, 0.9, 0.76)], [7, n(N.E3, 0.9, 0.76)]],
    // 14: Dm7 -> Gm7
    [[0, n(N.D3, 1.8, 0.9)], [2, n(N.C3, 0.9, 0.7)], [3, n(N.A2, 0.9, 0.68)], [4, n(N.G2, 1.8, 0.9)], [6, n(N.Bb2, 0.9, 0.74)], [7, n(N.D3, 0.9, 0.72)]],
    // 15: C7 turnaround
    [[0, n(N.C3, 2, 0.9)], [3, n(N.G2, 0.9, 0.72)], [4, n(N.C3, 1.6, 0.84)], [6, n(N.C3, 0.9, 0.78, N.Bb2)]],
  ];
  bassBars.forEach((entries, bar) => {
    entries.forEach(([step, ev]) => putBass(bar, step, ev));
  });

  // ---------------- WARM CHORD STABS (tasteful, breathing, NOT relentless arps) ----------------
  const chordDefs: [number, number[]][] = [
    [0, [N.Bb3, N.D4, N.F4, N.A4]], // Bbmaj7
    [1, [N.Bb3, N.D4, N.E4, N.G4]], // C9/7
    [2, [N.A3, N.C4, N.E4, N.G4]],  // Am7
    [3, [N.A3, N.C4, N.D4, N.F4]],  // Dm7
    [4, [N.Bb3, N.D4, N.F4, N.G4]], // Gm7
    [5, [N.Bb3, N.D4, N.E4, N.G4]], // C9
    [6, [N.A3, N.C4, N.E4, N.F4]],  // Fmaj7
    [7, [N.A3, N.C4, N.Eb4, N.F4]], // F7 flavor
    [8, [N.A3, N.C4, N.E4, N.F4]],  // Dm9 color
    [9, [N.Bb3, N.D4, N.F4, N.G4]], // Gm7
    [10, [N.Bb3, N.D4, N.E4, N.G4]],// C9
    [11, [N.A3, N.C4, N.E4, N.G4]], // Fmaj7/9
    [12, [N.Bb3, N.D4, N.F4, N.A4]],// Bbmaj7
    [13, [N.G3, N.Cs4, N.E4, N.A4]],// A7
    [14, [N.A3, N.C4, N.D4, N.F4]], // Dm7
    [15, [N.Bb3, N.D4, N.E4, N.G4]],// C9
  ];
  chordDefs.forEach(([bar, notes]) => {
    if (bar === 14) {
      // Split Dm7 / Gm7 bar
      putChord(bar, 0, c(notes, 3.2, 0.44));
      putChord(bar, 4, c([N.Bb3, N.D4, N.F4, N.G4], 3.2, 0.44));
    } else if (bar % 2 === 0) {
      // Warm sustained pad hit + gentle offbeat comp
      putChord(bar, 0, c(notes, 3.6, 0.42));
      putChord(bar, 5, c(notes, 1.8, 0.3));
    } else {
      // Groovy syncopated electric-piano / retro stab
      putChord(bar, 0, c(notes, 2.2, 0.38));
      putChord(bar, 3, c(notes, 1.6, 0.3));
      putChord(bar, 6, c(notes, 1.5, 0.34));
    }
  });

  // ---------------- HUMANIZED RETRO DRUMS & FILLS ----------------
  for (let bar = 0; bar < TOTAL_BARS; bar++) {
    const isFillBar = bar === 7 || bar === 15;
    const isSectionB = bar >= 8;

    // Kick groove (with subtle human variations on odd vs even bars)
    hit(bar, 0, 'kick', isSectionB ? 0.96 : 0.9);
    if (bar % 2 === 0) {
      hit(bar, 3, 'kickSoft', 0.6);
      hit(bar, 5, 'kick', 0.8);
    } else {
      hit(bar, 4, 'kick', 0.72);
      if (!isFillBar) hit(bar, 6, 'kickSoft', 0.64);
    }

    // Backbeat snare + occasional soft ghost notes
    hit(bar, 2, 'snare', isSectionB ? 0.82 : 0.72);
    if (!isFillBar) {
      hit(bar, 6, 'snare', isSectionB ? 0.86 : 0.76);
      if (bar % 2 === 0) hit(bar, 7, 'snareGhost', 0.32, 0.5);
    }

    // Crisp hi-hat pocket (closed + open accents)
    for (let s = 0; s < STEPS_PER_BAR; s++) {
      if (isFillBar && s >= 5) continue;
      if (s === 4 && bar % 4 === 2) {
        hit(bar, s, 'hatOpen', isSectionB ? 0.48 : 0.38);
      } else {
        const vel = s % 2 === 0 ? 0.36 : 0.24;
        hit(bar, s, 'hat', isSectionB ? vel + 0.06 : vel);
      }
    }

    // Real human drum fills at the end of Section A (bar 7) and Section B (bar 15)
    if (bar === 7) {
      hit(bar, 5, 'tomHi', 0.65);
      hit(bar, 6, 'snare', 0.75);
      hit(bar, 6, 'snareGhost', 0.5, 0.5);
      hit(bar, 7, 'tomLo', 0.8);
      hit(bar, 7, 'hatOpen', 0.42);
    } else if (bar === 15) {
      hit(bar, 4, 'snare', 0.72);
      hit(bar, 5, 'tomHi', 0.76);
      hit(bar, 5, 'tomHi', 0.58, 0.5);
      hit(bar, 6, 'snare', 0.84);
      hit(bar, 6, 'tomLo', 0.74, 0.5);
      hit(bar, 7, 'kick', 0.9);
      hit(bar, 7, 'snare', 0.92);
    }
  }

  return { lead, counter, bass, chords, drums };
}
