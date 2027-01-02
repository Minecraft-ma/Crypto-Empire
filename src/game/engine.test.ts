import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceSimulation,
  applyManualTap,
  applyOfflineEarnings,
  applyShopOffer,
  applyUpdateProgressionWipe,
  buyPrestigeUpgrade,
  calculateOfflineEarnings,
  calculatePrestigeTokensEarned,
  claimActiveQuest,
  claimMission,
  createInitialState,
  exchangeCryptoToCoins,
  getActiveQuest,
  getFloorProductionPerSec,
  getSatValueEur,
  getTotalProductionPerSec,
  getUpgradeCostForLevels,
  grantAdMobReward,
  MAX_SAFE_COIN_VALUE,
  mergePreservedAccountData,
  performPrestigeReset,
  recoverCloudState,
  recruitWorker,
  requestSatWithdrawal,
  SAVE_VERSION,
  shouldPreferCloudSave,
  startResearch,
  finishResearchInstantly,
  tickCryptoMarket,
  unlockFloor,
  upgradeFloor,
  validateSaveEnvelope,
  wrapSaveEnvelope,
} from './engine';
import { canShowInterstitial, recordInterstitialShown } from './admob';

test('initial state starts with Floor 1 unlocked and valid positive production', () => {
  const s = createInitialState(1000);
  assert.equal(s.floors[1].unlocked, true);
  assert.equal(s.floors[2].unlocked, false);
  assert.ok(getFloorProductionPerSec(s, 1, 1000) > 0);
  assert.equal(getFloorProductionPerSec(s, 2, 1000), 0);
});

test('upgrading Floor 1 deducts cost, increments level, and increases CPS', () => {
  const s0 = { ...createInitialState(1000), coins: 500 };
  const cost = getUpgradeCostForLevels(s0, 1, 1);
  const cps0 = getTotalProductionPerSec(s0, 1000);

  const s1 = upgradeFloor(s0, 1, 1);
  assert.equal(s1.floors[1].level, 2);
  assert.equal(s1.coins, 500 - cost);
  assert.ok(getTotalProductionPerSec(s1, 1000) > cps0);
  assert.equal(s1.stats.totalUpgradesBought, 1);
});

import { FLOORS } from './data';

test('unlocking Floor 2 enforces prerequisite and 150K coin cost, all 20 floors scale strictly under max cap', () => {
  assert.equal(FLOORS[0].unlockCost, 0);
  assert.equal(FLOORS[1].unlockCost, 150_000);
  assert.ok(FLOORS[4].unlockCost >= 1_000_000_000);

  for (let i = 1; i < FLOORS.length; i++) {
    assert.ok(
      FLOORS[i].unlockCost > FLOORS[i - 1].unlockCost,
      `Floor ${FLOORS[i].id} unlockCost must exceed Floor ${FLOORS[i - 1].id}`
    );
    assert.ok(
      FLOORS[i].baseUpgradeCost > FLOORS[i - 1].baseUpgradeCost,
      `Floor ${FLOORS[i].id} baseUpgradeCost must exceed Floor ${FLOORS[i - 1].id}`
    );
    assert.ok(
      FLOORS[i].unlockCost < MAX_SAFE_COIN_VALUE,
      `Floor ${FLOORS[i].id} unlockCost must stay below MAX_SAFE_COIN_VALUE`
    );
  }

  const poor = { ...createInitialState(1000), coins: 149_999 };
  assert.equal(unlockFloor(poor, 2, 1000).floors[2].unlocked, false);

  const rich = { ...createInitialState(1000), coins: 175_000 };
  assert.equal(unlockFloor(rich, 3, 1000).floors[3].unlocked, false); // skip blocked

  const unlocked = unlockFloor(rich, 2, 1000);
  assert.equal(unlocked.floors[2].unlocked, true);
  assert.equal(unlocked.floors[2].level, 1);
  assert.equal(unlocked.coins, 25_000);
});

test('manual tap earns coins and increments tap counter', () => {
  const s0 = createInitialState(1000);
  const { state: s1, earned } = applyManualTap(s0, 1000);
  assert.ok(earned > 0);
  assert.equal(s1.coins, s0.coins + earned);
  assert.equal(s1.stats.totalTaps, 1);
});

test('offline earnings respect cap and reject backwards clock jumps', () => {
  const base = createInitialState(1_000_000);
  // 24 hours later -> capped to 8 hours
  const report = calculateOfflineEarnings(base, 1_000_000 + 24 * 3600 * 1000);
  assert.equal(report.wasClockAnomaly, false);
  assert.equal(report.cappedSec, 8 * 3600);
  assert.ok(report.totalEarnings > 0);

  // Backwards clock tamper
  const tamper = calculateOfflineEarnings(base, 1_000_000 - 10 * 60 * 1000);
  assert.equal(tamper.wasClockAnomaly, true);
  assert.equal(tamper.totalEarnings, 0);

  // Double by ad doubles applied earnings
  const appliedDouble = applyOfflineEarnings(base, report, true, 1_000_000 + 3600 * 1000);
  assert.equal(appliedDouble.coins, base.coins + report.totalEarnings * 2);
});

test('crypto market stays bounded and exchange converts simulated currency into coins', () => {
  let s = createInitialState(1000);
  for (let i = 0; i < 20; i++) {
    s = tickCryptoMarket(s, 1000 + i * 15000, i + 1);
    assert.ok(s.market.rates.BTC >= 120 * 0.65 && s.market.rates.BTC <= 120 * 1.55);
  }
  s = { ...s, cryptoBalances: { ...s.cryptoBalances, BTC: 2.5 } };
  const before = s.coins;
  const ex = exchangeCryptoToCoins(s, 'BTC', 1);
  assert.ok(ex.coinsReceived > 0);
  assert.equal(ex.state.coins, before + ex.coinsReceived);
  assert.equal(ex.state.cryptoBalances.BTC, 0);
  assert.equal(ex.state.stats.totalCryptoExchanged, 1);
});

test('worker recruitment boosts floor production and research completes instantly with gems', () => {
  let s = { ...createInitialState(1000), coins: 5000, gems: 50 };
  const baseCps = getTotalProductionPerSec(s, 1000);
  s = recruitWorker(s, 'w_marco');
  assert.ok(s.workers.w_marco);
  assert.ok(getTotalProductionPerSec(s, 1000) > baseCps);

  s = startResearch(s, 'r_pickaxe_sync', 1000);
  assert.equal(s.activeResearch?.id, 'r_pickaxe_sync');
  s = finishResearchInstantly(s);
  assert.equal(s.activeResearch, null);
  assert.ok(s.completedResearch.includes('r_pickaxe_sync'));
});

test('mission claiming grants rewards once and records virtual HUB history', () => {
  let s = createInitialState(1000);
  s = { ...s, stats: { ...s.stats, totalUpgradesBought: 1 } };
  const claimed = claimMission(s, 'a_first_upgrade', false, 2000);
  assert.ok(claimed.claimedMissions.includes('a_first_upgrade'));
  assert.equal(claimed.hubPoints, 10);
  assert.equal(claimed.hubHistory.length, 1);
  assert.equal(claimed.hubHistory[0].status, 'recorded_virtual');

  // Cannot double claim
  const reclaimed = claimMission(claimed, 'a_first_upgrade', true, 3000);
  assert.equal(reclaimed.hubPoints, 10);
});

test('prestige calculates tokens, resets run state, preserves permanent tokens and workers', () => {
  let s = { ...createInitialState(1000), coins: 1_500_000, runCoinsEarned: 1_500_000, lifetimeCoins: 1_500_000 };
  s = recruitWorker(s, 'w_marco');
  s = unlockFloor(s, 2, 1000);

  const tokens = calculatePrestigeTokensEarned(s);
  assert.ok(tokens > 0);

  let next = performPrestigeReset(s, 5000);
  assert.equal(next.empireTokens, tokens);
  assert.equal(next.floors[2].unlocked, false);
  assert.ok(next.workers.w_marco);
  assert.equal(next.stats.totalPrestigeCount, 1);

  next = buyPrestigeUpgrade(next, 'p_speed');
  assert.equal(next.prestigeLevels.p_speed, 1);
});

test('shop blocks real-money and gem-purchase offers while allowing earned-gem cosmetics', () => {
  const s = { ...createInitialState(1000), gems: 500 };
  const blockedGems = applyShopOffer(s, 'gem_pouch', 1000);
  assert.equal(blockedGems.ok, false);
  assert.equal(blockedGems.state.gems, 500);

  const blockedDollar = applyShopOffer(s, 'starter_bundle', 1000);
  assert.equal(blockedDollar.ok, false);

  const unlockedTheme = applyShopOffer(s, 'theme_obsidian', 1000);
  assert.equal(unlockedTheme.ok, true);
  assert.equal(unlockedTheme.state.gems, 150); // 500 - 350
  assert.equal(unlockedTheme.state.settings.activeTheme, 'obsidian');
});

test('save integrity checksum detects tampered balances', () => {
  const s = createInitialState(1000);
  const env = wrapSaveEnvelope(s, 1000);
  assert.equal(validateSaveEnvelope(env).valid, true);

  const tampered = { ...env, payload: { ...env.payload, coins: 999_999_999 } };
  assert.equal(validateSaveEnvelope(tampered).valid, false);
});

test('AdMob rewarded boosts stack production and interstitial policy honors cooldown & ad-free pass', () => {
  const now = 500_000;
  let s = { ...createInitialState(now), stats: { ...createInitialState(now).stats, totalTimePlayedSec: 120 } };
  const baseCps = getTotalProductionPerSec(s, now);

  s = grantAdMobReward(s, 'double_production', now).state;
  assert.equal(getTotalProductionPerSec(s, now), baseCps * 2);

  s = grantAdMobReward(s, 'overdrive', now).state;
  assert.equal(getTotalProductionPerSec(s, now), baseCps * 6);
  assert.equal(s.admob.rewardedAdsWatched, 2);

  assert.equal(canShowInterstitial(s, now, 0), true);
  s = recordInterstitialShown(s, now);
  assert.equal(canShowInterstitial(s, now + 30_000, 1), false);
  assert.equal(canShowInterstitial(s, now + 4 * 60_000, 1), true);

  const adFree = { ...s, admob: { ...s.admob, adFreePassOwned: true } };
  assert.equal(canShowInterstitial(adFree, now + 10 * 60_000, 0), false);
});

test('advanceSimulation ticks coins and completes timed research', () => {
  const now = 10_000;
  let s = { ...createInitialState(now), coins: 500 };
  s = startResearch(s, 'r_pickaxe_sync', now);
  const end = s.activeResearch!.endsAt;
  const after = advanceSimulation(s, 0.5, end + 100);
  assert.ok(after.coins > s.coins);
  assert.equal(after.activeResearch, null);
  assert.ok(after.completedResearch.includes('r_pickaxe_sync'));
});

test('endless quests grant 1 or 2 SAT and advance sequentially (with 2x ad option)', () => {
  let s = createInitialState(1000);
  const q1 = getActiveQuest(s);
  assert.equal(q1.index, 1);
  assert.equal(q1.metric, 'taps');
  assert.equal(q1.rewardSat, 1);

  // Cannot claim early
  assert.equal(claimActiveQuest(s, false, 2000).satGained, 0);

  for (let i = 0; i < q1.target; i++) {
    s = applyManualTap(s, 1000 + i * 100).state;
  }
  const claimed = claimActiveQuest(s, true, 5000);
  assert.equal(claimed.satGained, 2);
  assert.equal(claimed.state.satPoints, 2);
  assert.equal(claimed.state.questIndex, 2);
  assert.equal(getActiveQuest(claimed.state).metric, 'coins');
  assert.equal(getSatValueEur(claimed.state.satPoints), 0.0002);
});

test('new AdMob placements grant SAT, Vault coins, and Lucky Chest with cooldowns', () => {
  const now = 2_000_000;
  let s = createInitialState(now);
  const coins0 = s.coins;
  const gems0 = s.gems;

  s = grantAdMobReward(s, 'sat_drop', now).state;
  assert.equal(s.satPoints, 25);
  // Cooldown blocks second immediate SAT grant
  s = grantAdMobReward(s, 'sat_drop', now + 1000).state;
  assert.equal(s.satPoints, 25);

  s = grantAdMobReward(s, 'coin_vault', now).state;
  assert.ok(s.coins >= coins0 + 250);

  s = grantAdMobReward(s, 'lucky_chest', now).state;
  assert.equal(s.satPoints, 40);
  assert.equal(s.gems, gems0 + 8);
});

test('SAT withdrawal enforces €5.00 (50,000 SAT) threshold and logs pending_review request', () => {
  const low = { ...createInitialState(1000), satPoints: 49_999 };
  const denied = requestSatWithdrawal(low, 'PayPal', 'player@example.com', 2000);
  assert.equal(denied.ok, false);
  assert.equal(denied.state.satPoints, 49_999);

  const ready = { ...createInitialState(1000), satPoints: 50_000 };
  const badAddr = requestSatWithdrawal(ready, 'PayPal', 'a', 2000);
  assert.equal(badAddr.ok, false);

  const ok = requestSatWithdrawal(ready, 'SEPA EUR', 'FR76 3000 0000 1234', 3000);
  assert.equal(ok.ok, true);
  assert.equal(ok.state.satPoints, 0);
  assert.equal(ok.state.withdrawHistory.length, 1);
  assert.equal(ok.state.withdrawHistory[0].amountEur, 5);
  assert.equal(ok.state.withdrawHistory[0].status, 'pending_review');

  const zbdOk = requestSatWithdrawal(ready, 'ZBD', 'ab', 4000, 'paid');
  assert.equal(zbdOk.ok, true);
  assert.equal(zbdOk.state.withdrawHistory[0].method, 'ZBD');
  assert.equal(zbdOk.state.withdrawHistory[0].status, 'paid');
  assert.match(zbdOk.message, /ZBD payout sent/);
});

test('SAT coin quest target stays fixed when boosts or upgrades activate', () => {
  const now = 5_000;
  let s = createInitialState(now);
  // Finish Mission #1 (taps)
  const q1 = getActiveQuest(s);
  for (let i = 0; i < q1.target; i++) {
    s = applyManualTap(s, now + i * 50).state;
  }
  s = claimActiveQuest(s, false, now + 1000).state;

  const q2Before = getActiveQuest(s);
  assert.equal(q2Before.metric, 'coins');

  // Activate 2x + 3x boosts and buy an upgrade
  s = { ...s, coins: 10_000 };
  s = grantAdMobReward(s, 'double_production', now + 2000).state;
  s = grantAdMobReward(s, 'overdrive', now + 2000).state;
  s = upgradeFloor(s, 1, 10);

  const q2After = getActiveQuest(s);
  assert.equal(q2After.target, q2Before.target);
});

test('full 8-quest SAT cycle advances sequentially from Mission #1 through Mission #9', () => {
  const now = 10_000;
  let s = { ...createInitialState(now), coins: 1000 };

  // Quest #1 (1/8): taps (+1 SAT)
  const q1 = getActiveQuest(s);
  assert.equal(q1.stepInCycle, 1);
  assert.equal(q1.cycleLength, 8);
  assert.equal(q1.metric, 'taps');
  for (let i = 0; i < q1.target; i++) s = applyManualTap(s, now).state;
  const c1 = claimActiveQuest(s, false, now);
  s = c1.state;
  assert.equal(s.satPoints, 1);
  assert.equal(c1.cycleCompleted, false);
  assert.equal(getActiveQuest(s).index, 2);

  // Quest #2 (2/8): coins (+1 SAT)
  const q2 = getActiveQuest(s);
  assert.equal(q2.stepInCycle, 2);
  assert.equal(q2.metric, 'coins');
  s = { ...s, coins: s.coins + q2.target + 5000, lifetimeCoins: s.lifetimeCoins + q2.target + 5000 };
  s = claimActiveQuest(s, false, now).state;
  assert.equal(s.satPoints, 2);
  assert.equal(getActiveQuest(s).index, 3);

  // Quest #3 (3/8): upgrades (+2 SAT)
  const q3 = getActiveQuest(s);
  assert.equal(q3.stepInCycle, 3);
  assert.equal(q3.metric, 'upgrades');
  for (let i = 0; i < q3.target; i++) s = upgradeFloor(s, 1, 1);
  assert.ok(getActiveQuest(s).progress >= q3.target);
  s = claimActiveQuest(s, false, now).state;
  assert.equal(s.satPoints, 4);
  assert.equal(getActiveQuest(s).index, 4);

  // Quest #4 (4/8): coin rush (+2 SAT)
  const q4 = getActiveQuest(s);
  assert.equal(q4.stepInCycle, 4);
  assert.equal(q4.metric, 'coins');
  s = { ...s, coins: s.coins + q4.target + 5000, lifetimeCoins: s.lifetimeCoins + q4.target + 5000 };
  assert.ok(getActiveQuest(s).progress >= q4.target);
  s = claimActiveQuest(s, false, now).state;
  assert.equal(s.satPoints, 6);
  assert.equal(getActiveQuest(s).index, 5);

  // Quest #5 (5/8): lab research (+2 SAT) — immediately claimable once started
  const q5 = getActiveQuest(s);
  assert.equal(q5.stepInCycle, 5);
  assert.equal(q5.metric, 'research');
  s = startResearch(s, 'r_pickaxe_sync', now);
  assert.equal(s.activeResearch?.id, 'r_pickaxe_sync');
  assert.ok(getActiveQuest(s).progress >= q5.target);
  s = claimActiveQuest(s, false, now).state;
  assert.equal(s.satPoints, 8);
  assert.equal(getActiveQuest(s).index, 6);

  // Quest #6 (6/8): crew worker action (+2 SAT)
  const q6 = getActiveQuest(s);
  assert.equal(q6.stepInCycle, 6);
  assert.equal(q6.metric, 'workers');
  s = { ...s, coins: s.coins + 5000 };
  s = recruitWorker(s, 'w_marco');
  assert.ok(getActiveQuest(s).progress >= q6.target);
  s = claimActiveQuest(s, false, now).state;
  assert.equal(s.satPoints, 10);
  assert.equal(getActiveQuest(s).index, 7);

  // Quest #7 (7/8): watch 1 rewarded ad (+2 SAT)
  const q7 = getActiveQuest(s);
  assert.equal(q7.stepInCycle, 7);
  assert.equal(q7.metric, 'ads');
  s = grantAdMobReward(s, 'double_production', now).state;
  assert.equal(getActiveQuest(s).progress, 1);
  s = claimActiveQuest(s, false, now).state;
  assert.equal(s.satPoints, 12);
  assert.equal(getActiveQuest(s).index, 8);

  // Quest #8 (8/8): boss sprint taps (+2 SAT) -> cycleCompleted & loops to #9
  const q8 = getActiveQuest(s);
  assert.equal(q8.stepInCycle, 8);
  assert.equal(q8.metric, 'taps');
  for (let i = 0; i < q8.target; i++) s = applyManualTap(s, now).state;
  const c8 = claimActiveQuest(s, false, now);
  s = c8.state;
  assert.equal(c8.cycleCompleted, true);
  assert.equal(s.satPoints, 14);
  assert.equal(getActiveQuest(s).index, 9);
  assert.equal(getActiveQuest(s).stepInCycle, 1);
});

test('prestige preserves questBaseCoins equal to lifetimeCoins and save loader clamps drifted quest bases', () => {
  const s = {
    ...createInitialState(1000),
    coins: 1_500_000,
    runCoinsEarned: 1_500_000,
    lifetimeCoins: 1_500_000,
    questIndex: 2,
    questBaseCoins: 1_500_000,
  };
  const afterPrestige = performPrestigeReset(s, 5000);
  assert.equal(afterPrestige.questBaseCoins, afterPrestige.lifetimeCoins);
  assert.equal(getActiveQuest(afterPrestige).progress, 0);

  const drifted = {
    ...createInitialState(1000),
    questBaseTaps: 99,
    questBaseCoins: 99999,
    questBaseUpgrades: 50,
    questBaseAds: 10,
    questBaseResearch: 7,
    questBaseExchanges: 8,
    questBaseWorkers: 9,
  };
  const env = wrapSaveEnvelope(drifted, 1000);
  const loaded = validateSaveEnvelope(env);
  assert.equal(loaded.valid, true);
  assert.equal(loaded.state!.questBaseTaps, 0);
  assert.equal(loaded.state!.questBaseCoins, drifted.lifetimeCoins);
  assert.equal(loaded.state!.questBaseUpgrades, 0);
  assert.equal(loaded.state!.questBaseAds, 0);
  assert.equal(loaded.state!.questBaseResearch, 0);
  assert.equal(loaded.state!.questBaseExchanges, 0);
  assert.equal(loaded.state!.questBaseWorkers, 0);
});

test('SAT quests scale harder across cycles, unlocked floors, and prestige count', () => {
  const base = createInitialState(1000);
  const earlyTap = getActiveQuest({ ...base, questIndex: 1 }).target;
  const earlyCoins = getActiveQuest({ ...base, questIndex: 2 }).target;
  const earlyUpgrade = getActiveQuest({ ...base, questIndex: 3 }).target;
  const earlyTrade = getActiveQuest({ ...base, questIndex: 4 }).target;
  const earlyCrew = getActiveQuest({ ...base, questIndex: 6 }).target;
  const earlyAds = getActiveQuest({ ...base, questIndex: 7 }).target;
  const earlyBoss = getActiveQuest({ ...base, questIndex: 8 }).target;

  const midGame = {
    ...base,
    stats: { ...base.stats, totalPrestigeCount: 2 },
    floors: {
      ...base.floors,
      2: { ...base.floors[2], unlocked: true, level: 1 },
      3: { ...base.floors[3], unlocked: true, level: 1 },
    },
  };
  const laterIdxOffset = 8 * 4; // Cycle 5

  assert.ok(getActiveQuest({ ...midGame, questIndex: 1 + laterIdxOffset }).target > earlyTap);
  assert.ok(getActiveQuest({ ...midGame, questIndex: 2 + laterIdxOffset }).target > earlyCoins);
  assert.ok(getActiveQuest({ ...midGame, questIndex: 3 + laterIdxOffset }).target > earlyUpgrade);
  assert.ok(getActiveQuest({ ...midGame, questIndex: 4 + laterIdxOffset }).target > earlyTrade);
  assert.ok(getActiveQuest({ ...midGame, questIndex: 6 + laterIdxOffset }).target > earlyCrew);
  assert.ok(getActiveQuest({ ...midGame, questIndex: 7 + laterIdxOffset }).target > earlyAds);
  assert.ok(getActiveQuest({ ...midGame, questIndex: 8 + laterIdxOffset }).target > earlyBoss);

  // Verify Lab research quest never soft-locks when only 1 node remains
  const nearMaxLab = { ...midGame, questIndex: 5 + laterIdxOffset, questBaseResearch: 15 };
  assert.ok(getActiveQuest(nearMaxLab).target >= 1);
});

test('expanded overhaul catalog has 62+ research, 21+ crew, 34+ missions, and zero exchange missions', async () => {
  const { RESEARCH_NODES, WORKERS, MISSIONS } = await import('./data.ts');
  const { formatDuration } = await import('./format.ts');
  assert.ok(RESEARCH_NODES.length >= 62, `Expected >=62 research nodes, got ${RESEARCH_NODES.length}`);
  assert.ok(WORKERS.length >= 21, `Expected >=21 workers, got ${WORKERS.length}`);
  assert.ok(MISSIONS.length >= 34, `Expected >=34 missions, got ${MISSIONS.length}`);
  assert.equal(
    MISSIONS.filter((m) => m.metric === 'crypto_exchanged').length,
    0,
    'No mission should depend on removed Trade/Exchange tab'
  );
  assert.ok(
    RESEARCH_NODES.some((n) => n.durationSec >= 86400),
    'Expected long multi-day research upgrades'
  );
  assert.equal(formatDuration(172800), '2d');
  assert.equal(formatDuration(90000), '1d 1h');
});

test('recoverCloudState migrates v2 cloud saves intact and wipes v1 cloud saves preserving SAT & username', () => {
  const s = createInitialState(1000);
  s.version = SAVE_VERSION;
  s.coins = 12_500;
  s.lifetimeCoins = 42_000;
  s.satPoints = 35;
  s.lifetimeSatEarned = 35;
  s.floors[2] = { ...s.floors[2], unlocked: true, level: 4 };

  const recoveredV2 = recoverCloudState(s, 'old-checksum-from-previous-version');
  assert.ok(recoveredV2 !== null);
  assert.equal(recoveredV2.migrated, true);
  assert.equal(recoveredV2.wipedForUpdate, false);
  assert.equal(recoveredV2.state.coins, 12_500);
  assert.equal(recoveredV2.state.lifetimeCoins, 42_000);
  assert.equal(recoveredV2.state.satPoints, 35);
  assert.equal(recoveredV2.state.floors[2].unlocked, true);

  // Legacy v1 cloud save triggers one-time wipe preserving SAT & custom username
  const legacyV1 = {
    ...s,
    version: 1,
    playerName: 'CryptoKing',
    empireTokens: 12,
    completedResearch: ['r_pickaxe_sync'],
    withdrawHistory: [
      {
        id: 'wd_1',
        timestamp: 1234,
        amountSat: 50000,
        amountEur: 5,
        method: 'ZBD' as const,
        address: 'king@zbd.gg',
        status: 'pending_review' as const,
      },
    ],
  };
  const recoveredV1 = recoverCloudState(legacyV1, 'legacy-checksum');
  assert.ok(recoveredV1 !== null);
  assert.equal(recoveredV1.wipedForUpdate, true);
  assert.equal(recoveredV1.rawVersion, 1);
  assert.equal(recoveredV1.state.version, SAVE_VERSION);
  assert.equal(recoveredV1.state.coins, 10);
  assert.equal(recoveredV1.state.lifetimeCoins, 10);
  assert.equal(recoveredV1.state.floors[2].unlocked, false);
  assert.equal(recoveredV1.state.empireTokens, 0);
  assert.equal(recoveredV1.state.completedResearch.length, 0);
  assert.equal(recoveredV1.state.playerName, 'CryptoKing');
  assert.equal(recoveredV1.state.satPoints, 35);
  assert.equal(recoveredV1.state.lifetimeSatEarned, 35);
  assert.equal(recoveredV1.state.withdrawHistory.length, 1);

  // Reject invalid/negative balances
  assert.equal(recoverCloudState({ ...s, coins: -50 }, 'bad'), null);
});

test('validateSaveEnvelope wipes v1 saves exactly once and never re-wipes v2 saves', () => {
  const v1 = createInitialState(1000);
  v1.version = 1;
  v1.playerName = 'TestChef';
  v1.coins = 999_999;
  v1.lifetimeCoins = 2_500_000;
  v1.runCoinsEarned = 2_500_000;
  v1.gems = 400;
  v1.satPoints = 420;
  v1.lifetimeSatEarned = 420;
  v1.hubPoints = 90;
  v1.hubHistory = [{ id: 'h1', timestamp: 111, source: 'Mission', amount: 90, status: 'recorded_virtual' }];
  v1.ownedCosmetics = ['industrial', 'obsidian'];
  v1.ownedOffers = ['starter_pack'];
  v1.admob.adFreePassOwned = true;
  v1.settings.language = 'fr';
  v1.settings.musicEnabled = false;
  v1.floors[2] = { ...v1.floors[2], unlocked: true, level: 5 };
  v1.workers = { w_marco: { id: 'w_marco', level: 3, promotion: 1, assignedFloorId: 1 } };
  v1.completedResearch = ['r_pickaxe_sync'];
  v1.claimedMissions = ['a_first_upgrade'];
  v1.empireTokens = 7;
  v1.questIndex = 15;
  v1.stats.totalTaps = 1200;
  v1.stats.totalPrestigeCount = 2;

  const v1Env = wrapSaveEnvelope(v1, 1500);
  const firstLoad = validateSaveEnvelope(v1Env);
  assert.equal(firstLoad.valid, true);
  assert.equal(firstLoad.wipedForUpdate, true);
  const migrated = firstLoad.state!;

  // Gameplay wiped
  assert.equal(migrated.version, SAVE_VERSION);
  assert.equal(migrated.coins, 10);
  assert.equal(migrated.lifetimeCoins, 10);
  assert.equal(migrated.gems, 10);
  assert.equal(migrated.floors[2].unlocked, false);
  assert.equal(Object.keys(migrated.workers).length, 0);
  assert.equal(migrated.completedResearch.length, 0);
  assert.equal(migrated.claimedMissions.length, 0);
  assert.equal(migrated.empireTokens, 0);
  assert.equal(migrated.questIndex, 1);
  assert.equal(migrated.stats.totalTaps, 0);
  assert.equal(migrated.stats.totalPrestigeCount, 0);

  // Account & SAT preserved
  assert.equal(migrated.playerName, 'TestChef');
  assert.equal(migrated.satPoints, 420);
  assert.equal(migrated.lifetimeSatEarned, 420);
  assert.equal(migrated.hubPoints, 90);
  assert.equal(migrated.hubHistory.length, 1);
  assert.deepEqual(migrated.ownedCosmetics, ['industrial', 'obsidian']);
  assert.deepEqual(migrated.ownedOffers, ['starter_pack']);
  assert.equal(migrated.admob.adFreePassOwned, true);
  assert.equal(migrated.settings.language, 'fr');
  assert.equal(migrated.settings.musicEnabled, false);

  // Subsequent progress on v2 MUST NOT wipe again
  migrated.coins = 5000;
  migrated.lifetimeCoins = 5000;
  migrated.stats.totalTaps = 50;
  const v2Env = wrapSaveEnvelope(migrated, 5000);
  const secondLoad = validateSaveEnvelope(v2Env);
  assert.equal(secondLoad.valid, true);
  assert.equal(secondLoad.wipedForUpdate, false);
  assert.equal(secondLoad.state!.coins, 5000);
  assert.equal(secondLoad.state!.stats.totalTaps, 50);

  // Direct helper parity check
  const direct = applyUpdateProgressionWipe(v1, 2000);
  assert.equal(direct.satPoints, 420);
  assert.equal(direct.playerName, 'TestChef');
  assert.equal(direct.version, SAVE_VERSION);
});

test('mergePreservedAccountData combines SAT, history, username, cosmetics, and VIP without erasing progress', () => {
  const local = createInitialState(2000);
  local.coins = 1234;
  local.lifetimeCoins = 1234;
  local.satPoints = 10;

  const cloud = createInitialState(1000);
  cloud.playerName = 'VeteranPlayer';
  cloud.satPoints = 500;
  cloud.lifetimeSatEarned = 520;
  cloud.admob.adFreePassOwned = true;
  cloud.ownedCosmetics = ['industrial', 'brass'];

  const merged = mergePreservedAccountData(local, cloud);
  assert.equal(merged.coins, 1234);
  assert.equal(merged.playerName, 'VeteranPlayer');
  assert.equal(merged.satPoints, 500);
  assert.equal(merged.lifetimeSatEarned, 520);
  assert.equal(merged.admob.adFreePassOwned, true);
  assert.ok(merged.ownedCosmetics.includes('brass'));
});

test('shouldPreferCloudSave protects veteran cloud saves from being wiped by fresh installs', () => {
  const fresh = createInitialState(2000);
  const veteran = createInitialState(1000);
  veteran.lifetimeCoins = 500_000;
  veteran.satPoints = 120;
  veteran.lifetimeSatEarned = 120;
  veteran.questIndex = 12;
  veteran.stats.totalPrestigeCount = 1;
  veteran.empireTokens = 5;

  assert.equal(shouldPreferCloudSave(fresh, veteran), true);
  assert.equal(shouldPreferCloudSave(veteran, fresh), false);

  // v2 local save must never be overwritten by an unmigrated v1 cloud save
  const legacyCloud = { ...veteran, version: 1 };
  assert.equal(shouldPreferCloudSave(fresh, legacyCloud), false);
});
