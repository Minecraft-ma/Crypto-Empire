import type { SupportedLanguage } from './i18n';

export type NavTab = 'mine' | 'upgrades' | 'research' | 'missions' | 'empire' | 'shop';

export type MachineCategory =
  | 'basic_gpu'
  | 'advanced_gpu'
  | 'asic'
  | 'server'
  | 'quantum'
  | 'experimental';

export type WorkerCategory =
  | 'technician'
  | 'engineer'
  | 'manager'
  | 'researcher'
  | 'director'
  | 'executive';

export type WorkerRarity = 'common' | 'rare' | 'epic' | 'legendary';

export type ResearchCategory =
  | 'mining_efficiency'
  | 'gpu_optimization'
  | 'energy_management'
  | 'automation'
  | 'worker_productivity'
  | 'offline_income'
  | 'crypto_production'
  | 'advanced_tech';

export type MissionKind = 'daily' | 'weekly' | 'achievement';

export type MissionMetric =
  | 'upgrades_bought'
  | 'coins_earned_session'
  | 'lifetime_coins'
  | 'floors_unlocked'
  | 'workers_recruited'
  | 'research_completed'
  | 'crypto_exchanged'
  | 'manual_taps'
  | 'prestige_count'
  | 'ads_watched';

export interface FloorPalette {
  wallTop: string;
  wallBottom: string;
  rock: string;
  beam: string;
  floorDeck: string;
  accent: string;
  lamp: string;
  stripe: string;
}

export interface FloorDefinition {
  id: number;
  name: string;
  subtitle: string;
  machineCategory: MachineCategory;
  machineName: string;
  unlockCost: number;
  baseUpgradeCost: number;
  costGrowth: number;
  baseProduction: number;
  coinSymbol: string;
  coinColor: string;
  palette: FloorPalette;
}

export interface CryptoCurrencyDef {
  id: string;
  symbol: string;
  name: string;
  isFictional: boolean;
  unlockFloor: number;
  baseRate: number; // simulated coin-units exchange value
  volatility: number;
  productionShare: number;
  accentColor: string;
  description: string;
}

export interface WorkerDef {
  id: string;
  name: string;
  title: string;
  category: WorkerCategory;
  rarity: WorkerRarity;
  portraitUrl: string;
  hireCostCoins: number;
  hireCostGems: number;
  bonusPercent: number; // per level floor or global boost
  bonusScope: 'floor' | 'global' | 'offline' | 'research';
  skillDescription: string;
}

export interface WorkerState {
  id: string;
  level: number;
  promotion: number; // 0 = base, 1 = bronze, 2 = silver, 3 = gold
  assignedFloorId: number | null;
}

export interface ResearchDef {
  id: string;
  name: string;
  category: ResearchCategory;
  tier: 1 | 2 | 3;
  description: string;
  costCoins: number;
  costGemsInstant: number;
  durationSec: number;
  prerequisites: string[];
  treePos: { col: number; row: number };
  bonusType:
    | 'all_production'
    | 'gpu_boost'
    | 'asic_boost'
    | 'energy_discount'
    | 'auto_collect'
    | 'worker_boost'
    | 'offline_cap_hours'
    | 'offline_rate'
    | 'crypto_rate'
    | 'tap_power'
    | 'research_speed'
    | 'quantum_boost';
  bonusValue: number; // e.g., 0.25 for +25%, or 4 for +4 hours
}

export interface MissionDef {
  id: string;
  kind: MissionKind;
  title: string;
  description: string;
  metric: MissionMetric;
  target: number;
  rewardCoins: number;
  rewardGems: number;
  rewardHub: number;
  rewardXp: number;
}

export interface PrestigeUpgradeDef {
  id: string;
  name: string;
  description: string;
  baseCost: number;
  costStep: number;
  maxLevel: number;
  effectPerLevel: number;
  effectKey:
    | 'mining_speed'
    | 'starting_capital'
    | 'offline_income'
    | 'production_multiplier'
    | 'research_speed';
}

export interface HubTransaction {
  id: string;
  timestamp: number;
  source: string;
  amount: number;
  status: 'recorded_virtual';
}

export interface WithdrawRequest {
  id: string;
  timestamp: number;
  amountSat: number;
  amountEur: number;
  method: 'ZBD' | 'PayPal' | 'SEPA EUR' | 'Bitcoin';
  address: string;
  status: 'pending_review' | 'paid' | 'rejected';
}

export interface RuntimeConfig {
  admobAppId: string;
  admobRewardedUnitId: string;
  admobInterstitialUnitId: string;
  admobMode: 'LIVE' | 'TEST_UNITS';
  minWithdrawSat: number;
  satValueEur: number;
  payoutsLive: boolean;
  zbdLive?: boolean;
  zbdMsatsPerSat?: number;
  zbdMaxRealSats?: number;
  billingLive: boolean;
  ssvEnabled: boolean;
}

export interface ActiveQuest {
  index: number;
  stepInCycle?: number;
  cycleLength?: number;
  title: string;
  detail: string;
  metric: 'taps' | 'coins' | 'upgrades' | 'ads' | 'research' | 'exchange' | 'workers';
  progress: number;
  target: number;
  rewardSat: 1 | 2;
  rewardCoins: number;
  rewardXp: number;
}

export interface BoostState {
  doubleProductionUntil: number; // ms epoch
  overdriveUntil: number; // ms epoch (3x speed)
  gemDropCooldownUntil: number; // ms epoch
  satDropCooldownUntil: number; // ms epoch
  coinVaultCooldownUntil: number; // ms epoch
  luckyChestCooldownUntil: number; // ms epoch
}

export interface AdMobState {
  rewardedAdsWatched: number;
  interstitialsShown: number;
  lastInterstitialAt: number;
  adFreePassOwned: boolean;
  lastAdEventNote: string | null;
}

export interface ShopOfferDef {
  id: string;
  section: 'gems' | 'bundles' | 'cosmetics' | 'pass';
  title: string;
  description: string;
  priceLabel: string;
  requiresRealPayment?: boolean;
  coinsGrant?: number;
  gemsGrant?: number;
  hubGrant?: number;
  boostMinutes?: number;
  grantsAdFree?: boolean;
  cosmeticId?: string;
}

export interface GameSettings {
  sfxEnabled: boolean;
  musicEnabled: boolean;
  muted: boolean;
  compactNumbers: boolean;
  buyAmount: 1 | 10 | 100 | 'max';
  activeTheme: 'industrial' | 'obsidian' | 'brass';
  language: SupportedLanguage;
}

export interface GameStats {
  totalTaps: number;
  totalUpgradesBought: number;
  totalCryptoExchanged: number;
  totalResearchCompleted: number;
  totalPrestigeCount: number;
  totalTimePlayedSec: number;
  totalOfflineCollected: number;
  highestCoinsPerSec: number;
  sessionCoinsEarned: number;
  sessionStartAt: number;
}

export interface ActiveResearch {
  id: string;
  startedAt: number;
  endsAt: number;
}

export interface FloorState {
  id: number;
  unlocked: boolean;
  level: number;
  lastPulseAt: number;
}

export interface MarketState {
  rates: Record<string, number>;
  previousRates: Record<string, number>;
  lastTickAt: number;
}

export interface GameState {
  version: number;
  playerName: string;
  coins: number;
  lifetimeCoins: number;
  runCoinsEarned: number;
  gems: number;
  hubPoints: number;
  satPoints: number;
  lifetimeSatEarned: number;
  questIndex: number;
  questBaseCoins: number;
  questBaseTaps: number;
  questBaseUpgrades: number;
  questBaseAds: number;
  questBaseResearch: number;
  questBaseExchanges: number;
  questBaseWorkers: number;
  withdrawHistory: WithdrawRequest[];
  empireTokens: number;
  xp: number;
  level: number;
  floors: Record<number, FloorState>;
  cryptoBalances: Record<string, number>;
  market: MarketState;
  workers: Record<string, WorkerState>;
  completedResearch: string[];
  activeResearch: ActiveResearch | null;
  claimedMissions: string[];
  missionDoubledIds: string[];
  prestigeLevels: Record<string, number>;
  hubHistory: HubTransaction[];
  ownedCosmetics: string[];
  ownedOffers: string[];
  boosts: BoostState;
  admob: AdMobState;
  settings: GameSettings;
  stats: GameStats;
  lastSavedAt: number;
  dailyResetKey: string;
}

export interface OfflineEarningsReport {
  elapsedSec: number;
  cappedSec: number;
  capHours: number;
  baseEarnings: number;
  bonusMultiplier: number;
  totalEarnings: number;
  wasClockAnomaly: boolean;
  anomalyReason: string | null;
  cryptoEarned: Record<string, number>;
}

export interface SaveEnvelope {
  payload: GameState;
  checksum: string;
  savedAt: number;
}
