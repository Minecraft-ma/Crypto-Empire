import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSongSchedule,
  STEPS_PER_BAR,
  SWING_RATIO,
  TOTAL_BARS,
  TOTAL_STEPS,
} from './musicScore';

test('song schedule spans 16 aligned bars with valid frequencies, durations, and velocities', () => {
  const song = buildSongSchedule();
  assert.equal(TOTAL_BARS, 16);
  assert.equal(TOTAL_STEPS, 128);
  assert.equal(song.lead.length, TOTAL_STEPS);
  assert.equal(song.counter.length, TOTAL_STEPS);
  assert.equal(song.bass.length, TOTAL_STEPS);
  assert.equal(song.chords.length, TOTAL_STEPS);
  assert.equal(song.drums.length, TOTAL_STEPS);
  assert.ok(SWING_RATIO > 0 && SWING_RATIO < 0.25);

  for (const ev of [...song.lead, ...song.counter, ...song.bass]) {
    if (!ev) continue;
    assert.ok(Number.isFinite(ev.freq) && ev.freq >= 50 && ev.freq <= 2000);
    assert.ok(ev.dur > 0 && ev.dur <= 8);
    assert.ok(ev.vel > 0 && ev.vel <= 1);
    if (ev.slideTo !== undefined) {
      assert.ok(Number.isFinite(ev.slideTo) && ev.slideTo >= 50 && ev.slideTo <= 2000);
    }
  }

  for (const ch of song.chords) {
    if (!ch) continue;
    assert.ok(ch.notes.length >= 3);
    assert.ok(ch.dur > 0 && ch.vel > 0 && ch.vel <= 1);
  }
});

test('lead melody breathes with rests, varied durations, and distinct A/B sections', () => {
  const song = buildSongSchedule();
  const sectionA = song.lead.slice(0, 8 * STEPS_PER_BAR);
  const sectionB = song.lead.slice(8 * STEPS_PER_BAR);

  const restsA = sectionA.filter((x) => x === null).length;
  const restsB = sectionB.filter((x) => x === null).length;
  assert.ok(restsA >= 12, 'Section A should include rests for natural phrasing');
  assert.ok(restsB >= 12, 'Section B should include rests for natural phrasing');

  const durations = new Set(song.lead.filter((x) => x !== null).map((x) => x!.dur));
  assert.ok(durations.size >= 4, 'Lead melody should vary note lengths');

  const freqsA = sectionA.map((x) => x?.freq ?? 0).join(',');
  const freqsB = sectionB.map((x) => x?.freq ?? 0).join(',');
  assert.notEqual(freqsA, freqsB, 'Section B should introduce a distinct melody');
});

test('drum fills trigger at transitions between Section A and Section B', () => {
  const song = buildSongSchedule();
  const bar7Hits = song.drums.slice(7 * STEPS_PER_BAR, 8 * STEPS_PER_BAR).flat();
  const bar15Hits = song.drums.slice(15 * STEPS_PER_BAR, 16 * STEPS_PER_BAR).flat();
  assert.ok(bar7Hits.some((h) => h.kind === 'tomHi' || h.kind === 'tomLo'));
  assert.ok(bar15Hits.some((h) => h.kind === 'tomHi' || h.kind === 'tomLo'));
});
