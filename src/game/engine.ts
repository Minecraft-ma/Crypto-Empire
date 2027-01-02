import {
  CRYPTO_CURRENCIES,
  FLOORS,
  MISSIONS,
  PRESTIGE_UPGRADES,
  RESEARCH_NODES,
  SHOP_OFFERS,
  WORKERS,
} from './data';
import type {
  CryptoCurrencyDef,
  ActiveQuest,
  FloorDefinition,
  FloorState,
  GameState,
  HubTransaction,
  MissionDef,
  OfflineEarningsReport,
  ResearchDef,
  SaveEnvelope,
  ShopOfferDef,
  WithdrawRequest,
  WorkerDef,
} from './types';
import { DEFAULT_PLAYER_NAME, sanitizeUsername } from './username';

export const SAVE_VERSION = 2;
export const BASE_OFFLINE_CAP_HOURS = 8;
export const MAX_OFFLINE_CLOCK_DRIFT_MS = 60_000; // 1 min future drift tolerance
export const MIN_OFFLINE_SEC_FOR_MODAL = 20;
export const MAX_SAFE_COIN_VALUE = 1e30;
export const PRESTIGE_BASE_THRESHOLD = 1_250_000;
export const GEM_DROP_COOLDOWN_MS = 10 * 60_000;
export const SAT_DROP_COOLDOWN_MS = 3 * 60_000;
export const COIN_VAULT_COOLDOWN_MS = 5 * 60_000;
export const LUCKY_CHEST_COOLDOWN_MS = 8 * 60_000;
export const SAT_VALUE_EUR = 0.0001; // 1 SAT = €0.0001
export const SAT_WITHDRAW_MIN = 50_000; // 50,000 SAT = €5.00 minimum withdrawal

export function getFloorDef(floorId: number): FloorDefinition | undefined {
  return FLOORS.find((f) => f.id === floorId);
}

export function getCryptoDef(symbol: string): CryptoCurrencyDef | undefined {
  return CRYPTO_CURRENCIES.find((c) => c.id === symbol);
}

export function getWorkerDef(id: string): WorkerDef | undefined {
  return WORKERS.find((w) => w.id === id);
}

export function getResearchDef(id: string): ResearchDef | undefined {
  return RESEARCH_NODES.find((r) => r.id === id);
}

export function getTodayKey(nowMs: number): string {
  const d = new Date(nowMs);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
    d.getUTCDate()
  ).padStart(2, '0')}`;
}

export function createInitialState(nowMs: number = Date.now()): GameState {
  const floors: Record<number, FloorState> = {};
  for (const f of FLOORS) {
    floors[f.id] = {
      id: f.id,
      unlocked: f.id === 1,
      level: f.id === 1 ? 1 : 0,
      lastPulseAt: nowMs,
    };
  }

  const cryptoBalances: Record<string, number> = {};
  const rates: Record<string, number> = {};
  for (const c of CRYPTO_CURRENCIES) {
    cryptoBalances[c.id] = 0;
    rates[c.id] = c.baseRate;
  }

  const prestigeLevels: Record<string, number> = {};
  for (const p of PRESTIGE_UPGRADES) {
    prestigeLevels[p.id] = 0;
  }

  return {
    version: SAVE_VERSION,
    playerName: 'Lead Miner',
    coins: 10,
    lifetimeCoins: 10,
    runCoinsEarned: 10,
    gems: 10,
    hubPoints: 0,
    satPoints: 0,
    lifetimeSatEarned: 0,
    questIndex: 1,
    questBaseCoins: 10,
    questBaseTaps: 0,
    questBaseUpgrades: 0,
    questBaseAds: 0,
    questBaseResearch: 0,
    questBaseExchanges: 0,
    questBaseWorkers: 0,
    withdrawHistory: [],
    empireTokens: 0,
    xp: 0,
    level: 1,
    floors,
    cryptoBalances,
    market: {
      rates,
      previousRates: { ...rates },
      lastTickAt: nowMs,
    },
    workers: {},
    completedResearch: [],
    activeResearch: null,
    claimedMissions: [],
    missionDoubledIds: [],
    prestigeLevels,
    hubHistory: [],
    ownedCosmetics: ['industrial'],
    ownedOffers: [],
    boosts: {
      doubleProductionUntil: 0,
      overdriveUntil: 0,
      gemDropCooldownUntil: 0,
      satDropCooldownUntil: 0,
      coinVaultCooldownUntil: 0,
      luckyChestCooldownUntil: 0,
    },
    admob: {
      rewardedAdsWatched: 0,
      interstitialsShown: 0,
      lastInterstitialAt: 0,
      adFreePassOwned: false,
      lastAdEventNote: null,
    },
    settings: {
      sfxEnabled: true,
      musicEnabled: true,
      muted: false,
      compactNumbers: true,
      buyAmount: 1,
      activeTheme: 'industrial',
      language: 'auto',
    },
    stats: {
      totalTaps: 0,
      totalUpgradesBought: 0,
      totalCryptoExchanged: 0,
      totalResearchCompleted: 0,
      totalPrestigeCount: 0,
      totalTimePlayedSec: 0,
      totalOfflineCollected: 0,
      highestCoinsPerSec: 0,
      sessionCoinsEarned: 0,
      sessionStartAt: nowMs,
    },
    lastSavedAt: nowMs,
    dailyResetKey: getTodayKey(nowMs),
  };
}

// Deterministic non-cryptographic integrity checksum for local save tamper detection
export function computeSaveChecksum(state: GameState): string {
  const canonical = [
    state.version,
    Math.floor(state.coins),
    Math.floor(state.lifetimeCoins),
    Math.floor(state.gems),
    Math.floor(state.hubPoints),
    Math.floor(state.empireTokens),
    state.level,
    Object.values(state.floors)
      .map((f) => `${f.id}:${f.unlocked ? 1 : 0}:${f.level}`)
      .join(','),
    state.completedResearch.slice().sort().join(','),
    state.claimedMissions.slice().sort().join(','),
    state.stats.totalPrestigeCount,
  ].join('|');

  let hash = 2166136261;
  for (let i = 0; i < canonical.length; i++) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function wrapSaveEnvelope(state: GameState, nowMs: number = Date.now()): SaveEnvelope {
  const payload: GameState = {
    ...state,
    lastSavedAt: nowMs,
  };
  return {
    payload,
    checksum: computeSaveChecksum(payload),
    savedAt: nowMs,
  };
}

function mergeAndNormalizeState(p: GameState): GameState {
  // Merge missing keys safely for forward compatibility across app updates
  const fresh = createInitialState(p.lastSavedAt || Date.now());
  return {
    ...fresh,
    ...p,
    floors: { ...fresh.floors, ...p.floors },
    cryptoBalances: { ...fresh.cryptoBalances, ...p.cryptoBalances },
    market: {
      ...fresh.market,
      ...p.market,
      rates: { ...fresh.market.rates, ...(p.market?.rates || {}) },
      previousRates: { ...fresh.market.previousRates, ...(p.market?.previousRates || {}) },
    },
    prestigeLevels: { ...fresh.prestigeLevels, ...p.prestigeLevels },
    boosts: { ...fresh.boosts, ...p.boosts },
    admob: { ...fresh.admob, ...p.admob },
    settings: { ...fresh.settings, ...p.settings, language: p.settings?.language || 'auto' },
    stats: { ...fresh.stats, ...p.stats },
    satPoints: Number.isFinite(p.satPoints) && p.satPoints >= 0 ? Math.min(1e9, p.satPoints) : 0,
    lifetimeSatEarned:
      Number.isFinite(p.lifetimeSatEarned) && p.lifetimeSatEarned >= 0 ? p.lifetimeSatEarned : 0,
    questIndex: Number.isFinite(p.questIndex) && p.questIndex >= 1 ? Math.floor(p.questIndex) : 1,
    questBaseCoins: Number.isFinite(p.questBaseCoins)
      ? Math.max(0, Math.min(p.questBaseCoins, p.lifetimeCoins))
      : p.lifetimeCoins,
    questBaseTaps: Number.isFinite(p.questBaseTaps)
      ? Math.max(0, Math.min(p.questBaseTaps, p.stats?.totalTaps || 0))
      : p.stats?.totalTaps || 0,
    questBaseUpgrades: Number.isFinite(p.questBaseUpgrades)
      ? Math.max(0, Math.min(p.questBaseUpgrades, p.stats?.totalUpgradesBought || 0))
      : p.stats?.totalUpgradesBought || 0,
    questBaseAds: Number.isFinite(p.questBaseAds)
      ? Math.max(0, Math.min(p.questBaseAds, p.admob?.rewardedAdsWatched || 0))
      : p.admob?.rewardedAdsWatched || 0,
    questBaseResearch: Number.isFinite(p.questBaseResearch)
      ? Math.max(0, Math.min(p.questBaseResearch, getResearchProgressCount(p as GameState)))
      : getResearchProgressCount(p as GameState),
    questBaseExchanges: Number.isFinite(p.questBaseExchanges)
      ? Math.max(0, Math.min(p.questBaseExchanges, p.stats?.totalCryptoExchanged || 0))
      : p.stats?.totalCryptoExchanged || 0,
    questBaseWorkers: Number.isFinite(p.questBaseWorkers)
      ? Math.max(0, Math.min(p.questBaseWorkers, getWorkerActionCount(p as GameState)))
      : getWorkerActionCount(p as GameState),
    withdrawHistory: Array.isArray(p.withdrawHistory)
      ? p.withdrawHistory.slice(0, 20).map((w) => {
          const rawMethod = String(w.method || 'PayPal').replace(' (Sim)', '');
          const method: WithdrawRequest['method'] =
            rawMethod === 'ZBD' || rawMethod === 'SEPA EUR' || rawMethod === 'Bitcoin'
              ? rawMethod
              : 'PayPal';
          const status: WithdrawRequest['status'] =
            w.status === 'paid' || w.status === 'rejected' ? w.status : 'pending_review';
          return { ...w, method, status };
        })
      : [],
  };
}

/**
 * One-time update migration (v1 -> v2): wipes all gameplay progression
 * (coins, floors, workers, research, missions, crypto, prestige, XP, stats)
 * while preserving SAT balance & history, custom username, settings,
 * cosmetics, owned offers, HUB history, and ad-free pass.
 */
export function applyUpdateProgressionWipe(
  state: GameState,
  nowMs: number = Date.now()
): GameState {
  const fresh = createInitialState(nowMs);
  const cleanedName = sanitizeUsername(state.playerName);
  const ownedCosmetics = Array.from(
    new Set(['industrial', ...(Array.isArray(state.ownedCosmetics) ? state.ownedCosmetics : [])])
  );
  const ownedOffers = Array.from(
    new Set(Array.isArray(state.ownedOffers) ? state.ownedOffers : [])
  );
  return {
    ...fresh,
    version: SAVE_VERSION,
    playerName: cleanedName.length >= 2 ? cleanedName : fresh.playerName,
    satPoints: Number.isFinite(state.satPoints) && state.satPoints >= 0 ? Math.min(1e9, state.satPoints) : 0,
    lifetimeSatEarned:
      Number.isFinite(state.lifetimeSatEarned) && state.lifetimeSatEarned >= 0
        ? state.lifetimeSatEarned
        : 0,
    withdrawHistory: Array.isArray(state.withdrawHistory) ? state.withdrawHistory.slice(0, 20) : [],
    hubPoints: Number.isFinite(state.hubPoints) && state.hubPoints >= 0 ? state.hubPoints : 0,
    hubHistory: Array.isArray(state.hubHistory) ? state.hubHistory.slice(0, 100) : [],
    ownedCosmetics,
    ownedOffers,
    admob: {
      ...fresh.admob,
      adFreePassOwned: Boolean(state.admob?.adFreePassOwned),
    },
    settings: {
      ...fresh.settings,
      ...(state.settings || {}),
      language: state.settings?.language || fresh.settings.language,
    },
    lastSavedAt: nowMs,
  };
}

/**
 * Merges preserved account-level fields (SAT, withdrawal history, username,
 * cosmetics, owned offers, HUB history, ad-free pass) from another save
 * without overwriting active v2 gameplay progress.
 */
export function mergePreservedAccountData(target: GameState, other: GameState): GameState {
  const targetName = sanitizeUsername(target.playerName);
  const otherName = sanitizeUsername(other.playerName);
  const targetIsDefault = !targetName || targetName === DEFAULT_PLAYER_NAME;
  const otherIsCustom = otherName.length >= 2 && otherName !== DEFAULT_PLAYER_NAME;
  const playerName =
    targetIsDefault && otherIsCustom
      ? otherName
      : targetName || otherName || DEFAULT_PLAYER_NAME;

  const wdMap = new Map<string, WithdrawRequest>();
  for (const w of [...(target.withdrawHistory || []), ...(other.withdrawHistory || [])]) {
    if (w && w.id) wdMap.set(w.id, w);
  }
  const withdrawHistory = Array.from(wdMap.values())
    .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
    .slice(0, 20);

  const hubMap = new Map<string, HubTransaction>();
  for (const h of [...(target.hubHistory || []), ...(other.hubHistory || [])]) {
    if (h && h.id) hubMap.set(h.id, h);
  }
  const hubHistory = Array.from(hubMap.values())
    .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
    .slice(0, 100);

  return {
    ...target,
    playerName,
    satPoints: Math.min(1e9, Math.max(target.satPoints || 0, other.satPoints || 0)),
    lifetimeSatEarned: Math.max(target.lifetimeSatEarned || 0, other.lifetimeSatEarned || 0),
    withdrawHistory,
    hubPoints: Math.max(target.hubPoints || 0, other.hubPoints || 0),
    hubHistory,
    ownedCosmetics: Array.from(
      new Set(['industrial', ...(target.ownedCosmetics || []), ...(other.ownedCosmetics || [])])
    ),
    ownedOffers: Array.from(
      new Set([...(target.ownedOffers || []), ...(other.ownedOffers || [])])
    ),
    admob: {
      ...target.admob,
      adFreePassOwned: Boolean(target.admob?.adFreePassOwned || other.admob?.adFreePassOwned),
    },
  };
}

export function validateSaveEnvelope(raw: unknown): {
  valid: boolean;
  state: GameState | null;
  reason?: string;
  wipedForUpdate?: boolean;
} {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, state: null, reason: 'Invalid save structure' };
  }
  const env = raw as Partial<SaveEnvelope>;
  if (!env.payload || typeof env.checksum !== 'string') {
    return { valid: false, state: null, reason: 'Missing save payload or checksum' };
  }

  const p = env.payload;
  if (
    !Number.isFinite(p.coins) ||
    p.coins < 0 ||
    p.coins > MAX_SAFE_COIN_VALUE ||
    !Number.isFinite(p.lifetimeCoins) ||
    p.lifetimeCoins < 0
  ) {
    return { valid: false, state: null, reason: 'Balance out of safe bounds' };
  }

  const expected = computeSaveChecksum(p);
  if (expected !== env.checksum) {
    return { valid: false, state: null, reason: 'Save checksum mismatch' };
  }

  const rawVersion = Number.isFinite(p.version) ? Math.floor(p.version) : 1;
  const normalized = mergeAndNormalizeState(p);
  if (rawVersion < SAVE_VERSION) {
    return {
      valid: true,
      state: applyUpdateProgressionWipe(normalized, Date.now()),
      wipedForUpdate: true,
    };
  }

  return { valid: true, state: normalized, wipedForUpdate: false };
}

/**
 * Safely recovers a Firestore cloud save even if an app update changed the
 * save schema or checksum formula, preventing accidental data loss.
 * Pre-SAVE_VERSION cloud saves run the one-time progression reset while
 * preserving SAT, withdrawal history, username, settings, and cosmetics.
 */
export function recoverCloudState(
  rawState: unknown,
  checksum?: string
): { state: GameState; migrated: boolean; wipedForUpdate: boolean; rawVersion: number } | null {
  if (!rawState || typeof rawState !== 'object') return null;
  const p = rawState as GameState;
  if (
    !Number.isFinite(p.coins) ||
    p.coins < 0 ||
    p.coins > MAX_SAFE_COIN_VALUE ||
    !Number.isFinite(p.lifetimeCoins) ||
    p.lifetimeCoins < 0 ||
    p.lifetimeCoins > MAX_SAFE_COIN_VALUE
  ) {
    return null;
  }
  const rawVersion = Number.isFinite(p.version) ? Math.floor(p.version) : 1;
  const normalized = mergeAndNormalizeState(p);
  const checksumOk = Boolean(checksum && computeSaveChecksum(p) === checksum);
  if (rawVersion < SAVE_VERSION) {
    return {
      state: applyUpdateProgressionWipe(normalized, Date.now()),
      migrated: true,
      wipedForUpdate: true,
      rawVersion,
    };
  }
  return { state: normalized, migrated: !checksumOk, wipedForUpdate: false, rawVersion };
}

/**
 * Computes a deterministic progress tuple so cloud sync never overwrites a
 * veteran save with a blank/starter install after an APK update or reinstall.
 */
export function computeProgressScore(state: GameState): number {
  const floorsUnlocked = Object.values(state.floors || {}).filter((f) => f?.unlocked).length;
  const researchCount = Array.isArray(state.completedResearch) ? state.completedResearch.length : 0;
  const prestige = Math.max(0, state.stats?.totalPrestigeCount || 0);
  const upgrades = Math.max(0, state.stats?.totalUpgradesBought || 0);
  const taps = Math.max(0, state.stats?.totalTaps || 0);
  const timePlayed = Math.max(0, state.stats?.totalTimePlayedSec || 0);
  return (
    prestige * 1_000_000_000 +
    Math.max(0, state.lifetimeSatEarned || 0) * 10_000_000 +
    Math.max(0, state.questIndex - 1) * 5_000_000 +
    Math.max(0, floorsUnlocked - 1) * 1_000_000 +
    researchCount * 500_000 +
    Math.max(0, state.empireTokens || 0) * 200_000 +
    Math.log10(Math.max(10, state.lifetimeCoins || 10)) * 50_000 +
    upgrades * 1_000 +
    Math.min(50_000, taps * 10) +
    Math.min(50_000, timePlayed)
  );
}

export function shouldPreferCloudSave(local: GameState, cloud: GameState): boolean {
  const localVersion = Number.isFinite(local.version) ? Math.floor(local.version) : 1;
  const cloudVersion = Number.isFinite(cloud.version) ? Math.floor(cloud.version) : 1;
  if (localVersion >= SAVE_VERSION && cloudVersion < SAVE_VERSION) return false;
  if (cloudVersion >= SAVE_VERSION && localVersion < SAVE_VERSION) return true;

  const cloudKeyAhead =
    cloud.stats.totalPrestigeCount > local.stats.totalPrestigeCount ||
    cloud.lifetimeSatEarned > local.lifetimeSatEarned ||
    cloud.satPoints > local.satPoints ||
    cloud.questIndex > local.questIndex ||
    cloud.lifetimeCoins > local.lifetimeCoins ||
    cloud.empireTokens > local.empireTokens ||
    cloud.completedResearch.length > local.completedResearch.length;
  const localKeyAhead =
    local.stats.totalPrestigeCount > cloud.stats.totalPrestigeCount ||
    local.lifetimeSatEarned > cloud.lifetimeSatEarned ||
    local.satPoints > cloud.satPoints ||
    local.questIndex > cloud.questIndex ||
    local.lifetimeCoins > cloud.lifetimeCoins ||
    local.empireTokens > cloud.empireTokens ||
    local.completedResearch.length > cloud.completedResearch.length;

  if (cloudKeyAhead && !localKeyAhead) return true;
  if (localKeyAhead && !cloudKeyAhead) return false;

  const cloudScore = computeProgressScore(cloud);
  const localScore = computeProgressScore(local);
  if (cloudScore !== localScore) return cloudScore > localScore;
  return (cloud.lastSavedAt || 0) > (local.lastSavedAt || 0);
}

export function getResearchBonusSum(state: GameState, bonusType: ResearchDef['bonusType']): number {
  let sum = 0;
  for (const id of state.completedResearch) {
    const def = getResearchDef(id);
    if (def && def.bonusType === bonusType) {
      sum += def.bonusValue;
    }
  }
  return sum;
}

export function getEnergyDiscountMultiplier(state: GameState): number {
  const discount = Math.min(0.45, getResearchBonusSum(state, 'energy_discount'));
  return 1 - discount;
}

export function getPrestigeEffect(
  state: GameState,
  effectKey: 'mining_speed' | 'starting_capital' | 'offline_income' | 'production_multiplier' | 'research_speed'
): number {
  const def = PRESTIGE_UPGRADES.find((u) => u.effectKey === effectKey);
  if (!def) return 0;
  const lvl = state.prestigeLevels[def.id] || 0;
  return lvl * def.effectPerLevel;
}

export function getWorkerAmplifier(state: GameState): number {
  return 1 + getResearchBonusSum(state, 'worker_boost');
}

export function getWorkerEffectiveBonus(state: GameState, workerId: string): number {
  const ws = state.workers[workerId];
  const def = getWorkerDef(workerId);
  if (!ws || !def) return 0;
  const promotionMult = 1 + ws.promotion * 0.5;
  return (def.bonusPercent / 100) * ws.level * promotionMult * getWorkerAmplifier(state);
}

export function getGlobalWorkerProductionMultiplier(state: GameState): number {
  let mult = 1;
  for (const w of Object.values(state.workers)) {
    const def = getWorkerDef(w.id);
    if (def && def.bonusScope === 'global') {
      mult += getWorkerEffectiveBonus(state, w.id);
    }
  }
  return mult;
}

export function getFloorWorkerMultiplier(state: GameState, floorId: number): number {
  let mult = 1;
  for (const w of Object.values(state.workers)) {
    const def = getWorkerDef(w.id);
    if (def && def.bonusScope === 'floor' && w.assignedFloorId === floorId) {
      mult += getWorkerEffectiveBonus(state, w.id);
    }
  }
  return mult;
}

export function getActiveBoostMultiplier(state: GameState, nowMs: number = Date.now()): number {
  let mult = 1;
  if (state.boosts.doubleProductionUntil > nowMs) mult *= 2;
  if (state.boosts.overdriveUntil > nowMs) mult *= 3;
  return mult;
}

export function getResearchSpeedMultiplier(state: GameState): number {
  let mult = 1 + getResearchBonusSum(state, 'research_speed') + getPrestigeEffect(state, 'research_speed');
  for (const w of Object.values(state.workers)) {
    const def = getWorkerDef(w.id);
    if (def && def.bonusScope === 'research') {
      mult += getWorkerEffectiveBonus(state, w.id);
    }
  }
  return mult;
}

export function getFloorProductionPerSec(
  state: GameState,
  floorId: number,
  nowMs: number = Date.now()
): number {
  const fState = state.floors[floorId];
  const fDef = getFloorDef(floorId);
  if (!fState || !fDef || !fState.unlocked || fState.level <= 0) return 0;

  // Every 15 levels awards a milestone x1.35 throughput bump
  const milestoneCount = Math.floor(fState.level / 15);
  const milestoneMult = Math.pow(1.35, milestoneCount);

  let categoryMult = 1;
  if (fDef.machineCategory === 'basic_gpu' || fDef.machineCategory === 'advanced_gpu') {
    categoryMult += getResearchBonusSum(state, 'gpu_boost');
  } else if (fDef.machineCategory === 'asic' || fDef.machineCategory === 'server') {
    categoryMult += getResearchBonusSum(state, 'asic_boost');
  } else {
    categoryMult += getResearchBonusSum(state, 'quantum_boost');
  }

  const researchAll = 1 + getResearchBonusSum(state, 'all_production');
  const prestigeSpeed = 1 + getPrestigeEffect(state, 'mining_speed');
  const prestigeMult = 1 + getPrestigeEffect(state, 'production_multiplier');
  const tokenPassive = 1 + state.empireTokens * 0.03;
  const globalWorkers = getGlobalWorkerProductionMultiplier(state);
  const floorWorkers = getFloorWorkerMultiplier(state, floorId);
  const boostMult = getActiveBoostMultiplier(state, nowMs);

  return (
    fDef.baseProduction *
    fState.level *
    milestoneMult *
    categoryMult *
    researchAll *
    prestigeSpeed *
    prestigeMult *
    tokenPassive *
    globalWorkers *
    floorWorkers *
    boostMult
  );
}

export function getTotalProductionPerSec(state: GameState, nowMs: number = Date.now()): number {
  let total = 0;
  for (const f of FLOORS) {
    total += getFloorProductionPerSec(state, f.id, nowMs);
  }
  return total;
}

export function getUpgradeCostForLevels(
  state: GameState,
  floorId: number,
  quantity: number
): number {
  const fState = state.floors[floorId];
  const fDef = getFloorDef(floorId);
  if (!fState || !fDef || !fState.unlocked || quantity <= 0) return 0;

  const discount = getEnergyDiscountMultiplier(state);
  let sum = 0;
  for (let i = 0; i < quantity; i++) {
    const lvl = fState.level + i;
    sum += fDef.baseUpgradeCost * Math.pow(fDef.costGrowth, Math.max(0, lvl - 1)) * discount;
  }
  return Math.ceil(sum);
}

export function getMaxAffordableUpgrades(state: GameState, floorId: number): number {
  const fState = state.floors[floorId];
  const fDef = getFloorDef(floorId);
  if (!fState || !fDef || !fState.unlocked) return 0;

  const discount = getEnergyDiscountMultiplier(state);
  let budget = state.coins;
  let count = 0;
  while (count < 250) {
    const nextCost = Math.ceil(
      fDef.baseUpgradeCost * Math.pow(fDef.costGrowth, Math.max(0, fState.level + count - 1)) * discount
    );
    if (budget < nextCost) break;
    budget -= nextCost;
    count++;
  }
  return count;
}

export function getResolvedBuyQuantity(
  state: GameState,
  floorId: number,
  overrideAmount?: 1 | 10 | 100 | 'max'
): { quantity: number; cost: number; canAfford: boolean } {
  const mode = overrideAmount ?? state.settings.buyAmount;
  if (mode === 'max') {
    const maxCount = getMaxAffordableUpgrades(state, floorId);
    if (maxCount <= 0) {
      return { quantity: 1, cost: getUpgradeCostForLevels(state, floorId, 1), canAfford: false };
    }
    return {
      quantity: maxCount,
      cost: getUpgradeCostForLevels(state, floorId, maxCount),
      canAfford: true,
    };
  }
  const cost = getUpgradeCostForLevels(state, floorId, mode);
  return { quantity: mode, cost, canAfford: state.coins >= cost };
}

export function xpNeededForLevel(level: number): number {
  return Math.floor(180 * Math.pow(1.52, Math.max(0, level - 1)));
}

export function grantXp(state: GameState, amount: number): GameState {
  if (amount <= 0) return state;
  let xp = state.xp + Math.floor(amount);
  let level = state.level;
  let gems = state.gems;

  while (xp >= xpNeededForLevel(level)) {
    xp -= xpNeededForLevel(level);
    level += 1;
    gems += 2; // modest level-up reward
  }

  return { ...state, xp, level, gems };
}

export function getTapPower(state: GameState, nowMs: number = Date.now()): number {
  const prod = getTotalProductionPerSec(state, nowMs);
  const tapResearch = 1 + getResearchBonusSum(state, 'tap_power');
  const base = Math.max(1, prod * 0.12 + state.level * 0.75);
  return Math.max(1, Math.ceil(base * tapResearch));
}

export function applyManualTap(state: GameState, nowMs: number = Date.now()): {
  state: GameState;
  earned: number;
} {
  const earned = getTapPower(state, nowMs);
  let next: GameState = {
    ...state,
    coins: state.coins + earned,
    lifetimeCoins: state.lifetimeCoins + earned,
    runCoinsEarned: state.runCoinsEarned + earned,
    stats: {
      ...state.stats,
      totalTaps: state.stats.totalTaps + 1,
      sessionCoinsEarned: state.stats.sessionCoinsEarned + earned,
    },
  };
  next = grantXp(next, 2);
  return { state: next, earned };
}

export function unlockFloor(state: GameState, floorId: number, nowMs: number = Date.now()): GameState {
  const fDef = getFloorDef(floorId);
  const fState = state.floors[floorId];
  if (!fDef || !fState || fState.unlocked) return state;
  if (floorId > 1 && !state.floors[floorId - 1]?.unlocked) return state;
  if (state.coins < fDef.unlockCost) return state;

  let next: GameState = {
    ...state,
    coins: state.coins - fDef.unlockCost,
    floors: {
      ...state.floors,
      [floorId]: {
        ...fState,
        unlocked: true,
        level: 1,
        lastPulseAt: nowMs,
      },
    },
  };
  next = grantXp(next, 25 + floorId * 6);
  return next;
}

export function upgradeFloor(
  state: GameState,
  floorId: number,
  amountOverride?: 1 | 10 | 100 | 'max'
): GameState {
  const fState = state.floors[floorId];
  if (!fState || !fState.unlocked) return state;

  const { quantity, cost, canAfford } = getResolvedBuyQuantity(state, floorId, amountOverride);
  if (!canAfford || quantity <= 0) return state;

  let next: GameState = {
    ...state,
    coins: Math.max(0, state.coins - cost),
    floors: {
      ...state.floors,
      [floorId]: {
        ...fState,
        level: fState.level + quantity,
      },
    },
    stats: {
      ...state.stats,
      totalUpgradesBought: state.stats.totalUpgradesBought + quantity,
    },
  };
  next = grantXp(next, quantity * 4);
  return next;
}

export function getUnlockedFloorCount(state: GameState): number {
  let count = 0;
  for (const f of FLOORS) {
    if (state.floors[f.id]?.unlocked) count++;
  }
  return count;
}

export function getCryptoProductionPerSec(
  state: GameState,
  symbol: string,
  nowMs: number = Date.now()
): number {
  const cDef = getCryptoDef(symbol);
  if (!cDef) return 0;
  if (getUnlockedFloorCount(state) < cDef.unlockFloor) return 0;

  let matchingFloorProd = 0;
  for (const f of FLOORS) {
    if (f.coinSymbol === symbol && state.floors[f.id]?.unlocked) {
      matchingFloorProd += getFloorProductionPerSec(state, f.id, nowMs);
    }
  }
  const baseProd = matchingFloorProd > 0 ? matchingFloorProd : getTotalProductionPerSec(state, nowMs) * 0.25;
  const cryptoBonus = 1 + getResearchBonusSum(state, 'crypto_rate');
  return (Math.log10(Math.max(10, baseProd + 10)) * cDef.productionShare * cryptoBonus) / 2;
}

export function advanceSimulation(
  state: GameState,
  dtSec: number,
  nowMs: number = Date.now()
): GameState {
  const clampedDt = Math.max(0, Math.min(dtSec, 1));
  if (clampedDt === 0) return state;

  const cps = getTotalProductionPerSec(state, nowMs);
  const earnedCoins = cps * clampedDt;

  const nextCrypto = { ...state.cryptoBalances };
  for (const c of CRYPTO_CURRENCIES) {
    const rate = getCryptoProductionPerSec(state, c.id, nowMs);
    if (rate > 0) {
      nextCrypto[c.id] = (nextCrypto[c.id] || 0) + rate * clampedDt;
    }
  }

  // Check active research completion
  let activeResearch = state.activeResearch;
  let completedResearch = state.completedResearch;
  let totalResearchCompleted = state.stats.totalResearchCompleted;
  let xpToAdd = 0;

  if (activeResearch && nowMs >= activeResearch.endsAt) {
    if (!completedResearch.includes(activeResearch.id)) {
      completedResearch = [...completedResearch, activeResearch.id];
      totalResearchCompleted += 1;
      xpToAdd += 45;
    }
    activeResearch = null;
  }

  let next: GameState = {
    ...state,
    coins: Math.min(MAX_SAFE_COIN_VALUE, state.coins + earnedCoins),
    lifetimeCoins: Math.min(MAX_SAFE_COIN_VALUE, state.lifetimeCoins + earnedCoins),
    runCoinsEarned: Math.min(MAX_SAFE_COIN_VALUE, state.runCoinsEarned + earnedCoins),
    cryptoBalances: nextCrypto,
    activeResearch,
    completedResearch,
    stats: {
      ...state.stats,
      totalTimePlayedSec: state.stats.totalTimePlayedSec + clampedDt,
      sessionCoinsEarned: state.stats.sessionCoinsEarned + earnedCoins,
      highestCoinsPerSec: Math.max(state.stats.highestCoinsPerSec, cps),
      totalResearchCompleted,
    },
  };

  if (xpToAdd > 0) {
    next = grantXp(next, xpToAdd);
  }

  // Tick simulated crypto market every 12 seconds
  if (nowMs - state.market.lastTickAt >= 12_000) {
    next = tickCryptoMarket(next, nowMs);
  }

  return next;
}

export function tickCryptoMarket(
  state: GameState,
  nowMs: number = Date.now(),
  seedOverride?: number
): GameState {
  const rates: Record<string, number> = { ...state.market.rates };
  const previousRates: Record<string, number> = { ...state.market.rates };

  CRYPTO_CURRENCIES.forEach((c, idx) => {
    const current = rates[c.id] ?? c.baseRate;
    const rawRand =
      seedOverride !== undefined
        ? Math.abs(Math.sin(seedOverride * 12.9898 + idx * 78.233))
        : Math.random();
    const wave = (rawRand * 2 - 1) * c.volatility;
    // Mean-reverting pull keeps simulated rates balanced within 0.65x..1.55x baseRate
    const meanPull = ((c.baseRate - current) / c.baseRate) * 0.25;
    const nextRate = current * (1 + wave + meanPull);
    const minRate = c.baseRate * 0.65;
    const maxRate = c.baseRate * 1.55;
    rates[c.id] = Number(Math.max(minRate, Math.min(maxRate, nextRate)).toFixed(2));
  });

  return {
    ...state,
    market: {
      rates,
      previousRates,
      lastTickAt: nowMs,
    },
  };
}

export function exchangeCryptoToCoins(
  state: GameState,
  symbol: string,
  fraction: number = 1
): { state: GameState; coinsReceived: number; cryptoSold: number } {
  const balance = state.cryptoBalances[symbol] || 0;
  const rate = state.market.rates[symbol] || 0;
  const clampedFraction = Math.max(0, Math.min(1, fraction));
  const sold = balance * clampedFraction;
  if (sold <= 0.0001 || rate <= 0) {
    return { state, coinsReceived: 0, cryptoSold: 0 };
  }

  // Scale value modestly by empire tier so late-game trading remains exciting
  const empireScale = Math.max(1, Math.sqrt(getTotalProductionPerSec(state) + 1) * 0.45);
  const coinsReceived = Math.max(1, Math.floor(sold * rate * empireScale));

  let next: GameState = {
    ...state,
    coins: Math.min(MAX_SAFE_COIN_VALUE, state.coins + coinsReceived),
    lifetimeCoins: Math.min(MAX_SAFE_COIN_VALUE, state.lifetimeCoins + coinsReceived),
    runCoinsEarned: Math.min(MAX_SAFE_COIN_VALUE, state.runCoinsEarned + coinsReceived),
    cryptoBalances: {
      ...state.cryptoBalances,
      [symbol]: Math.max(0, balance - sold),
    },
    stats: {
      ...state.stats,
      totalCryptoExchanged: state.stats.totalCryptoExchanged + 1,
      sessionCoinsEarned: state.stats.sessionCoinsEarned + coinsReceived,
    },
  };
  next = grantXp(next, 18);
  return { state: next, coinsReceived, cryptoSold: sold };
}

export function recruitWorker(state: GameState, workerId: string): GameState {
  const def = getWorkerDef(workerId);
  if (!def || state.workers[workerId]) return state;
  if (state.coins < def.hireCostCoins || state.gems < def.hireCostGems) return state;

  // Auto-assign floor workers to the highest unlocked floor lacking a worker
  let autoFloor: number | null = null;
  if (def.bonusScope === 'floor') {
    const taken = new Set(
      Object.values(state.workers)
        .map((w) => w.assignedFloorId)
        .filter((id): id is number => id !== null)
    );
    const unlockedIds = FLOORS.filter((f) => state.floors[f.id]?.unlocked).map((f) => f.id);
    autoFloor = unlockedIds.find((id) => !taken.has(id)) ?? unlockedIds[0] ?? 1;
  }

  let next: GameState = {
    ...state,
    coins: state.coins - def.hireCostCoins,
    gems: state.gems - def.hireCostGems,
    workers: {
      ...state.workers,
      [workerId]: {
        id: workerId,
        level: 1,
        promotion: 0,
        assignedFloorId: autoFloor,
      },
    },
  };
  next = grantXp(next, 30);
  return next;
}

export function getWorkerLevelCost(workerId: string, currentLevel: number): number {
  const def = getWorkerDef(workerId);
  if (!def) return 0;
  const base = def.hireCostCoins > 0 ? def.hireCostCoins * 0.9 : 50000;
  return Math.ceil(base * Math.pow(1.65, Math.max(0, currentLevel - 1)));
}

export function levelUpWorker(state: GameState, workerId: string): GameState {
  const ws = state.workers[workerId];
  if (!ws) return state;
  const cost = getWorkerLevelCost(workerId, ws.level);
  if (state.coins < cost) return state;

  return {
    ...state,
    coins: state.coins - cost,
    workers: {
      ...state.workers,
      [workerId]: {
        ...ws,
        level: ws.level + 1,
      },
    },
  };
}

export function getWorkerPromoteGemCost(currentPromotion: number): number {
  return 80 + currentPromotion * 90;
}

export function promoteWorker(state: GameState, workerId: string): GameState {
  const ws = state.workers[workerId];
  if (!ws || ws.promotion >= 3) return state;
  const gemCost = getWorkerPromoteGemCost(ws.promotion);
  if (state.gems < gemCost) return state;

  return {
    ...state,
    gems: state.gems - gemCost,
    workers: {
      ...state.workers,
      [workerId]: {
        ...ws,
        promotion: ws.promotion + 1,
      },
    },
  };
}

export function assignWorkerToFloor(
  state: GameState,
  workerId: string,
  floorId: number | null
): GameState {
  const ws = state.workers[workerId];
  if (!ws) return state;
  if (floorId !== null && !state.floors[floorId]?.unlocked) return state;

  return {
    ...state,
    workers: {
      ...state.workers,
      [workerId]: {
        ...ws,
        assignedFloorId: floorId,
      },
    },
  };
}

export function canStartResearch(state: GameState, researchId: string): boolean {
  const def = getResearchDef(researchId);
  if (!def) return false;
  if (state.completedResearch.includes(researchId)) return false;
  if (state.activeResearch !== null) return false;
  if (state.coins < def.costCoins) return false;
  return def.prerequisites.every((p) => state.completedResearch.includes(p));
}

export function startResearch(
  state: GameState,
  researchId: string,
  nowMs: number = Date.now()
): GameState {
  if (!canStartResearch(state, researchId)) return state;
  const def = getResearchDef(researchId)!;
  const speed = getResearchSpeedMultiplier(state);
  const adjustedMs = Math.max(2000, Math.round((def.durationSec * 1000) / speed));

  return {
    ...state,
    coins: state.coins - def.costCoins,
    activeResearch: {
      id: researchId,
      startedAt: nowMs,
      endsAt: nowMs + adjustedMs,
    },
  };
}

export function finishResearchInstantly(state: GameState): GameState {
  if (!state.activeResearch) return state;
  const def = getResearchDef(state.activeResearch.id);
  if (!def || state.gems < def.costGemsInstant) return state;

  const already = state.completedResearch.includes(def.id);
  let next: GameState = {
    ...state,
    gems: state.gems - def.costGemsInstant,
    completedResearch: already ? state.completedResearch : [...state.completedResearch, def.id],
    activeResearch: null,
    stats: {
      ...state.stats,
      totalResearchCompleted: state.stats.totalResearchCompleted + (already ? 0 : 1),
    },
  };
  next = grantXp(next, 45);
  return next;
}

export function getMissionProgress(state: GameState, mission: MissionDef): number {
  switch (mission.metric) {
    case 'upgrades_bought':
      return state.stats.totalUpgradesBought;
    case 'coins_earned_session':
      return state.stats.sessionCoinsEarned;
    case 'lifetime_coins':
      return state.lifetimeCoins;
    case 'floors_unlocked':
      return getUnlockedFloorCount(state);
    case 'workers_recruited':
      return Object.keys(state.workers).length;
    case 'research_completed':
      return state.stats.totalResearchCompleted;
    case 'crypto_exchanged':
      return state.stats.totalCryptoExchanged;
    case 'manual_taps':
      return state.stats.totalTaps;
    case 'prestige_count':
      return state.stats.totalPrestigeCount;
    case 'ads_watched':
      return state.admob.rewardedAdsWatched;
    default:
      return 0;
  }
}

export function claimMission(
  state: GameState,
  missionId: string,
  doubledByAd: boolean = false,
  nowMs: number = Date.now()
): GameState {
  const mission = MISSIONS.find((m) => m.id === missionId);
  if (!mission) return state;
  if (state.claimedMissions.includes(missionId)) return state;
  if (getMissionProgress(state, mission) < mission.target) return state;

  const mult = doubledByAd ? 2 : 1;
  const rewardHub = mission.rewardHub * mult;
  const hubHistory =
    rewardHub > 0
      ? [
          {
            id: `hub_${missionId}_${nowMs}`,
            timestamp: nowMs,
            source: `Mission: ${mission.title}${doubledByAd ? ' (2x Ad)' : ''}`,
            amount: rewardHub,
            status: 'recorded_virtual' as const,
          },
          ...state.hubHistory,
        ].slice(0, 50)
      : state.hubHistory;

  let next: GameState = {
    ...state,
    coins: state.coins + mission.rewardCoins * mult,
    lifetimeCoins: state.lifetimeCoins + mission.rewardCoins * mult,
    runCoinsEarned: state.runCoinsEarned + mission.rewardCoins * mult,
    gems: state.gems + mission.rewardGems * mult,
    hubPoints: state.hubPoints + rewardHub,
    hubHistory,
    claimedMissions: [...state.claimedMissions, missionId],
    missionDoubledIds: doubledByAd
      ? [...state.missionDoubledIds, missionId]
      : state.missionDoubledIds,
  };
  next = grantXp(next, mission.rewardXp * mult);
  return next;
}

export function getOfflineCapHours(state: GameState): number {
  return BASE_OFFLINE_CAP_HOURS + getResearchBonusSum(state, 'offline_cap_hours');
}

export function getOfflineBonusMultiplier(state: GameState): number {
  let mult = 1 + getResearchBonusSum(state, 'offline_rate') + getPrestigeEffect(state, 'offline_income');
  for (const w of Object.values(state.workers)) {
    const def = getWorkerDef(w.id);
    if (def && def.bonusScope === 'offline') {
      mult += getWorkerEffectiveBonus(state, w.id);
    }
  }
  return mult;
}

export function calculateOfflineEarnings(
  state: GameState,
  nowMs: number = Date.now()
): OfflineEarningsReport {
  const rawElapsedMs = nowMs - state.lastSavedAt;
  const capHours = getOfflineCapHours(state);
  const capSec = capHours * 3600;

  // Reject impossible backwards clock jumps (anti-tamper guard)
  if (rawElapsedMs < -MAX_OFFLINE_CLOCK_DRIFT_MS) {
    return {
      elapsedSec: 0,
      cappedSec: 0,
      capHours,
      baseEarnings: 0,
      bonusMultiplier: 1,
      totalEarnings: 0,
      wasClockAnomaly: true,
      anomalyReason: 'System clock moved backward relative to last save. Offline payout skipped.',
      cryptoEarned: {},
    };
  }

  const elapsedSec = Math.max(0, Math.floor(rawElapsedMs / 1000));
  const cappedSec = Math.min(elapsedSec, capSec);
  const cps = getTotalProductionPerSec(state, state.lastSavedAt);
  const baseEfficiency = 0.45; // tougher idle rate while app is closed
  const bonusMultiplier = getOfflineBonusMultiplier(state);
  const baseEarnings = Math.floor(cps * cappedSec * baseEfficiency);
  const totalEarnings = Math.min(MAX_SAFE_COIN_VALUE, Math.floor(baseEarnings * bonusMultiplier));

  const cryptoEarned: Record<string, number> = {};
  for (const c of CRYPTO_CURRENCIES) {
    const rate = getCryptoProductionPerSec(state, c.id, state.lastSavedAt);
    const amt = rate * cappedSec * 0.5;
    if (amt >= 0.001) {
      cryptoEarned[c.id] = Number(amt.toFixed(4));
    }
  }

  return {
    elapsedSec,
    cappedSec,
    capHours,
    baseEarnings,
    bonusMultiplier,
    totalEarnings,
    wasClockAnomaly: false,
    anomalyReason: null,
    cryptoEarned,
  };
}

export function applyOfflineEarnings(
  state: GameState,
  report: OfflineEarningsReport,
  doubledByAd: boolean = false,
  nowMs: number = Date.now()
): GameState {
  const mult = doubledByAd ? 2 : 1;
  const coinsGained = Math.floor(report.totalEarnings * mult);
  const nextCrypto = { ...state.cryptoBalances };
  for (const [sym, amt] of Object.entries(report.cryptoEarned)) {
    nextCrypto[sym] = (nextCrypto[sym] || 0) + amt * mult;
  }

  return {
    ...state,
    coins: Math.min(MAX_SAFE_COIN_VALUE, state.coins + coinsGained),
    lifetimeCoins: Math.min(MAX_SAFE_COIN_VALUE, state.lifetimeCoins + coinsGained),
    runCoinsEarned: Math.min(MAX_SAFE_COIN_VALUE, state.runCoinsEarned + coinsGained),
    cryptoBalances: nextCrypto,
    lastSavedAt: nowMs,
    stats: {
      ...state.stats,
      totalOfflineCollected: state.stats.totalOfflineCollected + coinsGained,
      sessionCoinsEarned: state.stats.sessionCoinsEarned + coinsGained,
    },
  };
}

export function calculatePrestigeTokensEarned(state: GameState): number {
  if (state.runCoinsEarned < PRESTIGE_BASE_THRESHOLD) return 0;
  return Math.max(1, Math.floor(Math.sqrt(state.runCoinsEarned / PRESTIGE_BASE_THRESHOLD) * 2));
}

export function performPrestigeReset(state: GameState, nowMs: number = Date.now()): GameState {
  const tokensEarned = calculatePrestigeTokensEarned(state);
  if (tokensEarned <= 0) return state;

  const startingCapital = 10 + getPrestigeEffect(state, 'starting_capital');
  const fresh = createInitialState(nowMs);

  return {
    ...fresh,
    playerName: state.playerName,
    coins: startingCapital,
    lifetimeCoins: state.lifetimeCoins,
    runCoinsEarned: 0,
    gems: state.gems,
    hubPoints: state.hubPoints,
    hubHistory: state.hubHistory,
    satPoints: state.satPoints,
    lifetimeSatEarned: state.lifetimeSatEarned,
    questIndex: state.questIndex,
    questBaseCoins: state.lifetimeCoins,
    questBaseTaps: state.stats.totalTaps,
    questBaseUpgrades: state.stats.totalUpgradesBought,
    questBaseAds: state.admob.rewardedAdsWatched,
    questBaseResearch: 0,
    questBaseExchanges: state.stats.totalCryptoExchanged,
    questBaseWorkers: getWorkerActionCount(state),
    withdrawHistory: state.withdrawHistory,
    empireTokens: state.empireTokens + tokensEarned,
    xp: state.xp,
    level: state.level,
    workers: state.workers, // retain recruited workers
    prestigeLevels: state.prestigeLevels,
    claimedMissions: state.claimedMissions,
    missionDoubledIds: state.missionDoubledIds,
    ownedCosmetics: state.ownedCosmetics,
    ownedOffers: state.ownedOffers,
    admob: state.admob,
    settings: state.settings,
    stats: {
      ...state.stats,
      totalPrestigeCount: state.stats.totalPrestigeCount + 1,
      sessionCoinsEarned: 0,
    },
    lastSavedAt: nowMs,
  };
}

export function getPrestigeUpgradeCost(upgradeId: string, currentLevel: number): number {
  const def = PRESTIGE_UPGRADES.find((u) => u.id === upgradeId);
  if (!def) return 99999;
  return def.baseCost + currentLevel * def.costStep;
}

export function buyPrestigeUpgrade(state: GameState, upgradeId: string): GameState {
  const def = PRESTIGE_UPGRADES.find((u) => u.id === upgradeId);
  if (!def) return state;
  const lvl = state.prestigeLevels[upgradeId] || 0;
  if (lvl >= def.maxLevel) return state;
  const cost = getPrestigeUpgradeCost(upgradeId, lvl);
  if (state.empireTokens < cost) return state;

  return {
    ...state,
    empireTokens: state.empireTokens - cost,
    prestigeLevels: {
      ...state.prestigeLevels,
      [upgradeId]: lvl + 1,
    },
  };
}

export function applyShopOffer(
  state: GameState,
  offerId: string,
  nowMs: number = Date.now()
): { state: GameState; ok: boolean; message: string } {
  const offer: ShopOfferDef | undefined = SHOP_OFFERS.find((o) => o.id === offerId);
  if (!offer) return { state, ok: false, message: 'Offer unavailable.' };
  if (offer.requiresRealPayment) {
    return {
      state,
      ok: false,
      message: 'Dollar & Gem purchases are locked until payment billing is active.',
    };
  }

  if (offer.cosmeticId && state.ownedCosmetics.includes(offer.cosmeticId)) {
    return {
      state: {
        ...state,
        settings: { ...state.settings, activeTheme: offer.cosmeticId as GameState['settings']['activeTheme'] },
      },
      ok: true,
      message: `Equipped ${offer.title}.`,
    };
  }

  if (offer.grantsAdFree && state.admob.adFreePassOwned) {
    return { state, ok: false, message: 'Ad-Free Empire Pass already owned.' };
  }

  const gemDelta = offer.gemsGrant || 0;
  if (gemDelta < 0 && state.gems < Math.abs(gemDelta)) {
    return { state, ok: false, message: 'Not enough Gems for this item.' };
  }

  const hubDelta = offer.hubGrant || 0;
  const coinsDelta = offer.coinsGrant || 0;
  const boostMs = (offer.boostMinutes || 0) * 60_000;
  const currentDouble = Math.max(nowMs, state.boosts.doubleProductionUntil);

  const hubHistory =
    hubDelta > 0
      ? [
          {
            id: `hub_shop_${offer.id}_${nowMs}`,
            timestamp: nowMs,
            source: `Shop: ${offer.title}`,
            amount: hubDelta,
            status: 'recorded_virtual' as const,
          },
          ...state.hubHistory,
        ].slice(0, 50)
      : state.hubHistory;

  const ownedCosmetics =
    offer.cosmeticId && !state.ownedCosmetics.includes(offer.cosmeticId)
      ? [...state.ownedCosmetics, offer.cosmeticId]
      : state.ownedCosmetics;

  const next: GameState = {
    ...state,
    coins: state.coins + coinsDelta,
    lifetimeCoins: state.lifetimeCoins + coinsDelta,
    runCoinsEarned: state.runCoinsEarned + coinsDelta,
    gems: state.gems + gemDelta,
    hubPoints: state.hubPoints + hubDelta,
    hubHistory,
    ownedCosmetics,
    ownedOffers: state.ownedOffers.includes(offer.id)
      ? state.ownedOffers
      : [...state.ownedOffers, offer.id],
    boosts: {
      ...state.boosts,
      doubleProductionUntil: boostMs > 0 ? currentDouble + boostMs : state.boosts.doubleProductionUntil,
    },
    admob: {
      ...state.admob,
      adFreePassOwned: state.admob.adFreePassOwned || Boolean(offer.grantsAdFree),
    },
    settings: offer.cosmeticId
      ? { ...state.settings, activeTheme: offer.cosmeticId as GameState['settings']['activeTheme'] }
      : state.settings,
  };

  return {
    state: next,
    ok: true,
    message: offer.cosmeticId
      ? `Unlocked & equipped ${offer.title}.`
      : `Purchased: ${offer.title}.`,
  };
}

export function getSatValueEur(satPoints: number): number {
  return Math.max(0, satPoints) * SAT_VALUE_EUR;
}

export function getResearchProgressCount(state: Partial<GameState>): number {
  const completed = Array.isArray(state.completedResearch) ? state.completedResearch.length : 0;
  const active = state.activeResearch ? 1 : 0;
  return completed + active;
}

export function getWorkerActionCount(state: Partial<GameState>): number {
  if (!state.workers || typeof state.workers !== 'object') return 0;
  return Object.values(state.workers).reduce((sum, w) => sum + Math.max(1, w?.level || 1), 0);
}

export function getCryptoExchangePreview(
  state: GameState,
  symbol: string,
  nowMs: number = Date.now()
): { balance: number; rate: number; payout: number; canSell: boolean } {
  const balance = state.cryptoBalances[symbol] || 0;
  const rate = state.market.rates[symbol] || 0;
  const empireScale = Math.max(1, Math.sqrt(getTotalProductionPerSec(state, nowMs) + 1) * 0.45);
  const canSell = balance > 0.0001 && rate > 0;
  const payout = canSell ? Math.max(1, Math.floor(balance * rate * empireScale)) : 0;
  return { balance, rate, payout, canSell };
}

export function getLabSummary(state: GameState): {
  allProductionPct: number;
  tapPowerPct: number;
  cryptoRatePct: number;
  workerBoostPct: number;
  offlineCapBonusHours: number;
  offlineRatePct: number;
} {
  return {
    allProductionPct: Math.round(
      (getResearchBonusSum(state, 'all_production') +
        getResearchBonusSum(state, 'gpu_boost') +
        getResearchBonusSum(state, 'asic_boost')) *
        100
    ),
    tapPowerPct: Math.round(getResearchBonusSum(state, 'tap_power') * 100),
    cryptoRatePct: Math.round(getResearchBonusSum(state, 'crypto_rate') * 100),
    workerBoostPct: Math.round(getResearchBonusSum(state, 'worker_boost') * 100),
    offlineCapBonusHours: Math.round(getResearchBonusSum(state, 'offline_cap_hours')),
    offlineRatePct: Math.round(getResearchBonusSum(state, 'offline_rate') * 100),
  };
}

export const SAT_QUEST_CYCLE_LENGTH = 8;

export function getActiveQuest(state: GameState): ActiveQuest {
  const idx = Math.max(1, state.questIndex || 1);
  const slot = (idx - 1) % SAT_QUEST_CYCLE_LENGTH;
  const stepInCycle = slot + 1;
  const tier = Math.floor((idx - 1) / SAT_QUEST_CYCLE_LENGTH);
  const floorsBonus = Math.max(0, getUnlockedFloorCount(state) - 1);
  const prestigeBonus = Math.min(20, Math.max(0, state.stats.totalPrestigeCount || 0));
  // Combined progression difficulty: scales with completed cycles, unlocked bays & prestiges
  const diff = tier + Math.floor(floorsBonus / 2) + prestigeBonus;
  const scale = Math.pow(1.65, Math.min(diff, 22));
  const rewardCoins = Math.round(75 * scale);
  const rewardXp = 25 + Math.min(diff * 12, 160);

  if (slot === 0) {
    const target = Math.min(350, 12 + diff * 12 + tier * 8);
    const progress = Math.max(0, state.stats.totalTaps - (state.questBaseTaps || 0));
    return {
      index: idx,
      stepInCycle,
      cycleLength: SAT_QUEST_CYCLE_LENGTH,
      title: `SAT #${idx} (1/8)`,
      detail: `Tap Mine Bay ${target}x`,
      metric: 'taps',
      progress,
      target,
      rewardSat: 1,
      rewardCoins,
      rewardXp,
    };
  }
  if (slot === 1) {
    const target = Math.max(80, Math.round(80 * Math.pow(2.35, Math.min(diff, 24))));
    const progress = Math.max(0, Math.floor(state.lifetimeCoins - (state.questBaseCoins || 0)));
    return {
      index: idx,
      stepInCycle,
      cycleLength: SAT_QUEST_CYCLE_LENGTH,
      title: `SAT #${idx} (2/8)`,
      detail: `Earn ${target.toLocaleString()} Coins`,
      metric: 'coins',
      progress,
      target,
      rewardSat: 1,
      rewardCoins: Math.round(rewardCoins * 1.25),
      rewardXp,
    };
  }
  if (slot === 2) {
    const target = Math.min(60, 3 + diff * 3 + tier * 2);
    const progress = Math.max(0, state.stats.totalUpgradesBought - (state.questBaseUpgrades || 0));
    return {
      index: idx,
      stepInCycle,
      cycleLength: SAT_QUEST_CYCLE_LENGTH,
      title: `SAT #${idx} (3/8)`,
      detail: `Upgrade Rigs ${target}x`,
      metric: 'upgrades',
      progress,
      target,
      rewardSat: 2,
      rewardCoins: Math.round(rewardCoins * 1.5),
      rewardXp: rewardXp + 15,
    };
  }
  if (slot === 3) {
    const target = Math.max(250, Math.round(250 * Math.pow(2.4, Math.min(diff, 24))));
    const progress = Math.max(0, Math.floor(state.lifetimeCoins - (state.questBaseCoins || 0)));
    return {
      index: idx,
      stepInCycle,
      cycleLength: SAT_QUEST_CYCLE_LENGTH,
      title: `SAT #${idx} (4/8)`,
      detail: `Coin Rush: ${target.toLocaleString()}`,
      metric: 'coins',
      progress,
      target,
      rewardSat: 2,
      rewardCoins: Math.round(rewardCoins * 1.65),
      rewardXp: rewardXp + 15,
    };
  }
  if (slot === 4) {
    const rawTarget = Math.min(3, 1 + Math.floor(diff / 3));
    const availableFromBase = Math.max(0, RESEARCH_NODES.length - (state.questBaseResearch || 0));
    const allDone = availableFromBase <= 0;
    const target = allDone ? 1 : Math.min(rawTarget, availableFromBase);
    const progress = allDone
      ? target
      : Math.max(0, getResearchProgressCount(state) - (state.questBaseResearch || 0));
    return {
      index: idx,
      stepInCycle,
      cycleLength: SAT_QUEST_CYCLE_LENGTH,
      title: `SAT #${idx} (5/8)`,
      detail: allDone
        ? 'Lab Mastered!'
        : target === 1
        ? 'Start 1 Lab Research'
        : `Start ${target} Lab Research`,
      metric: 'research',
      progress,
      target,
      rewardSat: 2,
      rewardCoins: Math.round(rewardCoins * 1.8),
      rewardXp: rewardXp + 20,
    };
  }
  if (slot === 5) {
    const target = Math.min(5, 1 + Math.floor(diff / 2));
    const progress = Math.max(0, getWorkerActionCount(state) - (state.questBaseWorkers || 0));
    return {
      index: idx,
      stepInCycle,
      cycleLength: SAT_QUEST_CYCLE_LENGTH,
      title: `SAT #${idx} (6/8)`,
      detail: target === 1 ? 'Hire or Level 1 Crew' : `Hire or Level Crew ${target}x`,
      metric: 'workers',
      progress,
      target,
      rewardSat: 2,
      rewardCoins: Math.round(rewardCoins * 1.9),
      rewardXp: rewardXp + 20,
    };
  }
  if (slot === 6) {
    const target = Math.min(3, 1 + Math.floor(diff / 4));
    const progress = Math.max(0, state.admob.rewardedAdsWatched - (state.questBaseAds || 0));
    return {
      index: idx,
      stepInCycle,
      cycleLength: SAT_QUEST_CYCLE_LENGTH,
      title: `SAT #${idx} (7/8)`,
      detail: target === 1 ? 'Watch 1 Rewarded Ad' : `Watch ${target} Rewarded Ads`,
      metric: 'ads',
      progress,
      target,
      rewardSat: 2,
      rewardCoins: Math.round(rewardCoins * 2.1),
      rewardXp: rewardXp + 25,
    };
  }
  const target = Math.min(500, 25 + diff * 20 + tier * 15);
  const progress = Math.max(0, state.stats.totalTaps - (state.questBaseTaps || 0));
  return {
    index: idx,
    stepInCycle,
    cycleLength: SAT_QUEST_CYCLE_LENGTH,
    title: `SAT #${idx} (8/8)`,
    detail: `Boss Sprint: Tap ${target}x`,
    metric: 'taps',
    progress,
    target,
    rewardSat: 2,
    rewardCoins: Math.round(rewardCoins * 2.6),
    rewardXp: rewardXp + 35,
  };
}

export function claimActiveQuest(
  state: GameState,
  doubledByAd: boolean = false,
  nowMs: number = Date.now()
): { state: GameState; satGained: number; coinsGained: number; cycleCompleted: boolean } {
  const q = getActiveQuest(state);
  if (q.progress < q.target) {
    return { state, satGained: 0, coinsGained: 0, cycleCompleted: false };
  }
  const mult = doubledByAd ? 2 : 1;
  const satGained = q.rewardSat * mult;
  const coinsGained = q.rewardCoins * mult;
  const cycleCompleted = (q.stepInCycle || 0) === SAT_QUEST_CYCLE_LENGTH;

  let next: GameState = {
    ...state,
    coins: Math.min(MAX_SAFE_COIN_VALUE, state.coins + coinsGained),
    lifetimeCoins: Math.min(MAX_SAFE_COIN_VALUE, state.lifetimeCoins + coinsGained),
    runCoinsEarned: Math.min(MAX_SAFE_COIN_VALUE, state.runCoinsEarned + coinsGained),
    satPoints: state.satPoints + satGained,
    lifetimeSatEarned: state.lifetimeSatEarned + satGained,
    questIndex: state.questIndex + 1,
    questBaseCoins: state.lifetimeCoins + coinsGained,
    questBaseTaps: state.stats.totalTaps,
    questBaseUpgrades: state.stats.totalUpgradesBought,
    questBaseAds: state.admob.rewardedAdsWatched,
    questBaseResearch: getResearchProgressCount(state),
    questBaseExchanges: state.stats.totalCryptoExchanged,
    questBaseWorkers: getWorkerActionCount(state),
    lastSavedAt: nowMs,
  };
  next = grantXp(next, q.rewardXp * mult);
  return { state: next, satGained, coinsGained, cycleCompleted };
}

export function requestSatWithdrawal(
  state: GameState,
  method: WithdrawRequest['method'],
  address: string,
  nowMs: number = Date.now(),
  initialStatus: WithdrawRequest['status'] = 'pending_review'
): { state: GameState; ok: boolean; message: string } {
  const cleanAddr = address.trim();
  if (state.satPoints < SAT_WITHDRAW_MIN) {
    return {
      state,
      ok: false,
      message: `Need ${SAT_WITHDRAW_MIN.toLocaleString()} SAT (€5.00) minimum to request withdrawal.`,
    };
  }
  const minAddrLen = method === 'ZBD' ? 2 : 4;
  if (!cleanAddr || cleanAddr.length < minAddrLen) {
    return { state, ok: false, message: 'Enter a valid destination email or address.' };
  }
  const amountSat = Math.floor(state.satPoints);
  const amountEur = Number((amountSat * SAT_VALUE_EUR).toFixed(4));
  const req: WithdrawRequest = {
    id: `wd_${nowMs}`,
    timestamp: nowMs,
    amountSat,
    amountEur,
    method,
    address: cleanAddr,
    status: initialStatus,
  };
  return {
    state: {
      ...state,
      satPoints: state.satPoints - amountSat,
      withdrawHistory: [req, ...state.withdrawHistory].slice(0, 20),
    },
    ok: true,
    message:
      initialStatus === 'paid'
        ? `ZBD payout sent: €${amountEur.toFixed(2)} (${amountSat.toLocaleString()} SAT).`
        : `Withdrawal queued for review: €${amountEur.toFixed(2)} (${amountSat.toLocaleString()} SAT).`,
  };
}

export function grantAdMobReward(
  state: GameState,
  rewardType:
    | 'double_production'
    | 'overdrive'
    | 'gem_drop'
    | 'sat_drop'
    | 'coin_vault'
    | 'lucky_chest'
    | 'quest_double'
    | 'mission_double'
    | 'offline_double',
  nowMs: number = Date.now()
): { state: GameState; summary: string } {
  let next: GameState = {
    ...state,
    admob: {
      ...state.admob,
      rewardedAdsWatched: state.admob.rewardedAdsWatched + 1,
      lastAdEventNote: `Rewarded ad completed (${rewardType.replace('_', ' ')})`,
    },
  };

  let summary = 'Reward granted.';

  if (rewardType === 'double_production') {
    const base = Math.max(nowMs, next.boosts.doubleProductionUntil);
    next = {
      ...next,
      boosts: { ...next.boosts, doubleProductionUntil: base + 15 * 60_000 },
    };
    summary = '2x Production Boost extended by 15 minutes.';
  } else if (rewardType === 'overdrive') {
    const base = Math.max(nowMs, next.boosts.overdriveUntil);
    next = {
      ...next,
      boosts: { ...next.boosts, overdriveUntil: base + 5 * 60_000 },
    };
    summary = '3x Power Surge active for 5 minutes.';
  } else if (rewardType === 'gem_drop') {
    if (nowMs >= next.boosts.gemDropCooldownUntil) {
      next = {
        ...next,
        gems: next.gems + 15,
        boosts: { ...next.boosts, gemDropCooldownUntil: nowMs + GEM_DROP_COOLDOWN_MS },
      };
      summary = '+15 Gems credited from AdMob Rewarded Drop.';
    } else {
      summary = 'Gem drop is on cooldown; ad count updated.';
    }
  } else if (rewardType === 'sat_drop') {
    if (nowMs >= next.boosts.satDropCooldownUntil) {
      next = {
        ...next,
        satPoints: next.satPoints + 25,
        lifetimeSatEarned: next.lifetimeSatEarned + 25,
        boosts: { ...next.boosts, satDropCooldownUntil: nowMs + SAT_DROP_COOLDOWN_MS },
      };
      summary = '+25 SAT (€0.0025) credited to wallet.';
    } else {
      summary = 'SAT drop is on cooldown; ad count updated.';
    }
  } else if (rewardType === 'coin_vault') {
    if (nowMs >= next.boosts.coinVaultCooldownUntil) {
      const bonus = Math.max(250, Math.floor(getTotalProductionPerSec(next, nowMs) * 600));
      next = {
        ...next,
        coins: Math.min(MAX_SAFE_COIN_VALUE, next.coins + bonus),
        lifetimeCoins: Math.min(MAX_SAFE_COIN_VALUE, next.lifetimeCoins + bonus),
        runCoinsEarned: Math.min(MAX_SAFE_COIN_VALUE, next.runCoinsEarned + bonus),
        boosts: { ...next.boosts, coinVaultCooldownUntil: nowMs + COIN_VAULT_COOLDOWN_MS },
      };
      summary = `+${bonus.toLocaleString()} Coins claimed from Gold Bank Vault.`;
    } else {
      summary = 'Bank Vault is on cooldown; ad count updated.';
    }
  } else if (rewardType === 'lucky_chest') {
    if (nowMs >= next.boosts.luckyChestCooldownUntil) {
      next = {
        ...next,
        coins: Math.min(MAX_SAFE_COIN_VALUE, next.coins + 250),
        lifetimeCoins: Math.min(MAX_SAFE_COIN_VALUE, next.lifetimeCoins + 250),
        runCoinsEarned: Math.min(MAX_SAFE_COIN_VALUE, next.runCoinsEarned + 250),
        gems: next.gems + 8,
        satPoints: next.satPoints + 15,
        lifetimeSatEarned: next.lifetimeSatEarned + 15,
        boosts: { ...next.boosts, luckyChestCooldownUntil: nowMs + LUCKY_CHEST_COOLDOWN_MS },
      };
      summary = 'Lucky Chest: +15 SAT, +8 Gems & +250 Coins!';
    } else {
      summary = 'Lucky Chest is on cooldown; ad count updated.';
    }
  } else if (rewardType === 'quest_double') {
    summary = 'Quest SAT reward doubled via AdMob Rewarded Video.';
  } else if (rewardType === 'mission_double') {
    summary = 'Mission reward doubled via AdMob Rewarded Video.';
  } else if (rewardType === 'offline_double') {
    summary = 'Offline earnings doubled via AdMob Rewarded Video.';
  }

  return { state: next, summary };
}
