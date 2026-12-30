import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createNpcAgent,
  getNpcWalkFrame,
  stepNpcAgent,
  triggerNpcCheer,
} from './npcBehavior';

test('NPC walks smoothly toward target station and pauses to inspect on arrival', () => {
  const stations = [90, 210, 330];
  const npc = createNpcAgent(0, stations, 48, 60, 520);
  npc.x = 90;
  npc.targetX = 140;
  npc.stationIndex = 1;

  let arrived = false;
  let sawFootstep = false;
  for (let i = 0; i < 40; i++) {
    const res = stepNpcAgent(npc, 0.05, { minX: 60, maxX: 520, stations });
    if (res.footstep) sawFootstep = true;
    if (res.startedInspect) {
      arrived = true;
      break;
    }
  }

  assert.equal(arrived, true);
  assert.equal(sawFootstep, true);
  assert.equal(npc.activity, 'inspect');
  assert.equal(npc.x, 140);
  assert.ok(npc.timer >= 1.3 && npc.timer <= 2.6);
});

test('NPC exits inspect state after timer expires and selects a bounded station', () => {
  const stations = [100, 250, 400];
  const npc = createNpcAgent(1, stations, 42, 60, 500);
  npc.x = 250;
  npc.activity = 'inspect';
  npc.timer = 0.2;
  npc.stationIndex = 1;

  stepNpcAgent(npc, 0.08, { minX: 60, maxX: 500, stations });
  assert.equal(npc.activity, 'inspect');

  stepNpcAgent(npc, 0.1, { minX: 60, maxX: 500, stations });
  stepNpcAgent(npc, 0.1, { minX: 60, maxX: 500, stations });

  assert.equal(npc.activity, 'walk');
  assert.ok(npc.targetX >= 60 && npc.targetX <= 500);
  assert.notEqual(npc.stationIndex, 1);
});

test('NPC walk frame advances only with distance traveled and never escapes bay bounds', () => {
  const npc = createNpcAgent(0, [80, 520], 45, 70, 480);
  npc.x = 75;
  npc.targetX = 999; // intentionally out of bounds

  const seenFrames = new Set<number>();
  for (let i = 0; i < 200; i++) {
    stepNpcAgent(npc, 0.05, { minX: 70, maxX: 480, stations: [80, 460] });
    assert.ok(npc.x >= 70 && npc.x <= 480, `NPC escaped bounds: ${npc.x}`);
    seenFrames.add(getNpcWalkFrame(npc));
  }

  assert.ok(seenFrames.size >= 3, 'Expected articulated multi-frame walk cycle');
});

test('triggerNpcCheer interrupts walking briefly and resumes cleanly', () => {
  const npc = createNpcAgent(0, [100, 300], 45, 60, 500);
  const startX = npc.x;
  triggerNpcCheer(npc, 0.35);
  assert.equal(npc.activity, 'cheer');
  assert.equal(npc.hopPhase, 1);

  stepNpcAgent(npc, 0.1, { minX: 60, maxX: 500, stations: [100, 300] });
  assert.equal(npc.x, startX);
  assert.ok(npc.hopPhase < 1);

  for (let i = 0; i < 6; i++) {
    stepNpcAgent(npc, 0.06, { minX: 60, maxX: 500, stations: [100, 300] });
  }
  assert.equal(npc.activity, 'walk');
});
