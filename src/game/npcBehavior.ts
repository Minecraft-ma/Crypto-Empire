export type NpcActivity = 'walk' | 'inspect' | 'cheer';

export type NpcArchetype = 'miner' | 'tech' | 'quantum' | 'supervisor';

export interface NpcAgent {
  id: number;
  x: number;
  targetX: number;
  dir: 1 | -1;
  speed: number;
  activity: NpcActivity;
  timer: number;
  /** Accumulated horizontal distance in virtual px — drives walk gait so feet never skate. */
  walkDistance: number;
  /** 0..1 normalized bob/hop amount when cheering or reacting to a player tap. */
  hopPhase: number;
  /** Current station index being inspected or walked toward. */
  stationIndex: number;
  /** Idle breathing / blink phase in seconds. */
  idleTime: number;
}

export interface NpcStepConfig {
  minX: number;
  maxX: number;
  stations: readonly number[];
  speedMultiplier?: number;
}

const DEFAULT_MIN_X = 60;
const DEFAULT_MAX_X = 560;

function pickNextStation(
  agent: NpcAgent,
  stations: readonly number[],
  fallbackMin: number,
  fallbackMax: number
): { index: number; x: number } {
  if (stations.length === 0) {
    const mid = (fallbackMin + fallbackMax) * 0.5;
    const x = agent.x < mid ? fallbackMax - 12 : fallbackMin + 12;
    return { index: 0, x };
  }
  if (stations.length === 1) {
    return { index: 0, x: Math.max(fallbackMin, Math.min(fallbackMax, stations[0])) };
  }

  // Deterministic pseudo-random pick based on agent state so behavior feels lively & organic
  const seed = Math.abs(Math.sin(agent.id * 12.9898 + agent.idleTime * 7.233 + agent.stationIndex * 3.17));
  let idx = Math.floor(seed * stations.length) % stations.length;
  if (idx === agent.stationIndex) {
    idx = (idx + 1 + (agent.id % (stations.length - 1))) % stations.length;
  }
  const rawX = stations[idx];
  return { index: idx, x: Math.max(fallbackMin, Math.min(fallbackMax, rawX)) };
}

export function createNpcAgent(
  id: number,
  stations: readonly number[],
  speed: number,
  minX = DEFAULT_MIN_X,
  maxX = DEFAULT_MAX_X
): NpcAgent {
  const safeStations = stations.length > 0 ? stations : [(minX + maxX) * 0.5];
  const startIdx = id % safeStations.length;
  const startX = Math.max(minX, Math.min(maxX, safeStations[startIdx] + (id % 2 === 0 ? -18 : 18)));
  const targetIdx = (startIdx + 1) % safeStations.length;
  const targetX = Math.max(minX, Math.min(maxX, safeStations[targetIdx]));
  return {
    id,
    x: startX,
    targetX,
    dir: targetX >= startX ? 1 : -1,
    speed,
    activity: 'walk',
    timer: 0,
    walkDistance: id * 14,
    hopPhase: 0,
    stationIndex: targetIdx,
    idleTime: id * 1.37,
  };
}

export function triggerNpcCheer(agent: NpcAgent, durationSec = 0.55): void {
  if (agent.activity !== 'cheer') {
    agent.timer = durationSec;
  } else {
    agent.timer = Math.max(agent.timer, durationSec * 0.7);
  }
  agent.activity = 'cheer';
  agent.hopPhase = 1;
}

export function stepNpcAgent(
  agent: NpcAgent,
  dt: number,
  config: NpcStepConfig
): { footstep: boolean; startedInspect: boolean } {
  const safeDt = Math.max(0, Math.min(0.1, dt));
  const minX = config.minX;
  const maxX = Math.max(minX, config.maxX);
  const speedMult = Math.max(0.5, Math.min(2.4, config.speedMultiplier ?? 1));

  agent.idleTime += safeDt;
  let footstep = false;
  let startedInspect = false;

  if (agent.hopPhase > 0) {
    agent.hopPhase = Math.max(0, agent.hopPhase - safeDt * 2.6);
  }

  if (agent.activity === 'cheer') {
    agent.timer -= safeDt;
    if (agent.timer <= 0) {
      agent.activity = 'walk';
      agent.hopPhase = 0;
    }
    agent.x = Math.max(minX, Math.min(maxX, agent.x));
    return { footstep, startedInspect };
  }

  if (agent.activity === 'inspect') {
    agent.timer -= safeDt;
    if (agent.timer <= 0) {
      const next = pickNextStation(agent, config.stations, minX, maxX);
      agent.stationIndex = next.index;
      agent.targetX = next.x;
      agent.dir = agent.targetX >= agent.x ? 1 : -1;
      agent.activity = 'walk';
    }
    agent.x = Math.max(minX, Math.min(maxX, agent.x));
    return { footstep, startedInspect };
  }

  // Walking toward target station
  const targetX = Math.max(minX, Math.min(maxX, agent.targetX));
  const delta = targetX - agent.x;
  const dist = Math.abs(delta);
  const stepDist = agent.speed * speedMult * safeDt;

  if (dist <= Math.max(2, stepDist)) {
    agent.x = targetX;
    agent.walkDistance += dist;
    agent.activity = 'inspect';
    // Deterministic 1.3s to 2.5s inspection duration
    const inspectHash = Math.abs(Math.sin(agent.idleTime * 5.13 + agent.id * 2.71));
    agent.timer = 1.3 + inspectHash * 1.2;
    startedInspect = true;
    return { footstep, startedInspect };
  }

  const prevStepBucket = Math.floor(agent.walkDistance / 11);
  agent.dir = delta >= 0 ? 1 : -1;
  agent.x = Math.max(minX, Math.min(maxX, agent.x + agent.dir * stepDist));
  agent.walkDistance += stepDist;
  const nextStepBucket = Math.floor(agent.walkDistance / 11);
  if (nextStepBucket > prevStepBucket) {
    footstep = true;
  }

  return { footstep, startedInspect };
}

/** Returns 0..3 integer gait frame driven directly by distance walked. */
export function getNpcWalkFrame(agent: NpcAgent): number {
  if (agent.activity !== 'walk') return 0;
  return Math.floor(agent.walkDistance / 6.5) % 4;
}

export function getNpcBlinkOpen(agent: NpcAgent): boolean {
  const cycle = (agent.idleTime + agent.id * 1.9) % 4.6;
  return cycle < 4.44;
}
