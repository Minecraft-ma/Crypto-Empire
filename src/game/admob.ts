import type { GameState } from './types';

export type AdRewardPlacement =
  | 'double_production'
  | 'overdrive'
  | 'gem_drop'
  | 'sat_drop'
  | 'coin_vault'
  | 'lucky_chest'
  | 'quest_double'
  | 'mission_double'
  | 'offline_double';

export interface AdUnitSpec {
  placement: AdRewardPlacement;
  label: string;
  unitId: string; // Unity Ads Placement ID
  durationSec: number;
  rewardSummary: string;
}

// Unity Ads configuration for Crypto Empire (Game ID 800562433)
export const UNITY_ADS_CONFIG = {
  provider: 'Unity Ads' as const,
  gameId: '800562433',
  rewardedPlacementId: 'BP_Rewarded_Android',
  interstitialPlacementId: 'BP_Interstitial_Android',
  bannerPlacementId: 'BP_Banner_Android',
  mode: 'UNITY_ADS_ANDROID' as const,
};

export const REWARDED_PLACEMENTS: Record<AdRewardPlacement, AdUnitSpec> = {
  double_production: {
    placement: 'double_production',
    label: '2x Production Boost',
    unitId: UNITY_ADS_CONFIG.rewardedPlacementId,
    durationSec: 5,
    rewardSummary: '+15 minutes of 2x coin output across all floors',
  },
  overdrive: {
    placement: 'overdrive',
    label: '3x Power Surge',
    unitId: UNITY_ADS_CONFIG.rewardedPlacementId,
    durationSec: 5,
    rewardSummary: '+5 minutes of 3x turbine & rig speed (stacks with 2x)',
  },
  gem_drop: {
    placement: 'gem_drop',
    label: 'Free Gem Crate',
    unitId: UNITY_ADS_CONFIG.rewardedPlacementId,
    durationSec: 5,
    rewardSummary: '+15 Premium Gems (10m cooldown)',
  },
  sat_drop: {
    placement: 'sat_drop',
    label: 'Piggy SAT Drop',
    unitId: UNITY_ADS_CONFIG.rewardedPlacementId,
    durationSec: 5,
    rewardSummary: '+25 SAT (€0.0025 value · 3m cooldown)',
  },
  coin_vault: {
    placement: 'coin_vault',
    label: 'Gold Bank Vault',
    unitId: UNITY_ADS_CONFIG.rewardedPlacementId,
    durationSec: 5,
    rewardSummary: 'Instant +10 min of mining output (min 250 Coins · 5m cooldown)',
  },
  lucky_chest: {
    placement: 'lucky_chest',
    label: 'Lucky Mystery Chest',
    unitId: UNITY_ADS_CONFIG.rewardedPlacementId,
    durationSec: 5,
    rewardSummary: 'Bundle: +15 SAT, +8 Gems & +250 Coins (8m cooldown)',
  },
  quest_double: {
    placement: 'quest_double',
    label: '2x Quest Reward',
    unitId: UNITY_ADS_CONFIG.rewardedPlacementId,
    durationSec: 5,
    rewardSummary: 'Double your active Mission SAT reward (+1→+2 or +2→+4 SAT)',
  },
  mission_double: {
    placement: 'mission_double',
    label: 'Double Mission Reward',
    unitId: UNITY_ADS_CONFIG.rewardedPlacementId,
    durationSec: 5,
    rewardSummary: 'Claim 2x Coins, Gems, XP, and virtual HUB points',
  },
  offline_double: {
    placement: 'offline_double',
    label: '2x Offline Earnings',
    unitId: UNITY_ADS_CONFIG.rewardedPlacementId,
    durationSec: 5,
    rewardSummary: 'Double your collected offline coins & crypto',
  },
};

export const INTERSTITIAL_COOLDOWN_MS = 3.5 * 60_000; // minimum 3.5 min gap
export const MAX_INTERSTITIALS_PER_SESSION = 4;

export function canShowInterstitial(
  state: GameState,
  nowMs: number = Date.now(),
  sessionShownCount: number = 0
): boolean {
  if (state.admob.adFreePassOwned) return false;
  if (sessionShownCount >= MAX_INTERSTITIALS_PER_SESSION) return false;
  if (state.stats.totalTimePlayedSec < 120) return false; // protect early session UX
  if (state.admob.lastInterstitialAt > 0 && nowMs - state.admob.lastInterstitialAt < INTERSTITIAL_COOLDOWN_MS) {
    return false;
  }
  return true;
}

export function recordInterstitialShown(state: GameState, nowMs: number = Date.now()): GameState {
  return {
    ...state,
    admob: {
      ...state.admob,
      interstitialsShown: state.admob.interstitialsShown + 1,
      lastInterstitialAt: nowMs,
      lastAdEventNote: 'Interstitial displayed on natural break.',
    },
  };
}

interface AndroidNativeAdsBridge {
  isAvailable?: () => boolean;
  getProvider?: () => string;
  getStatus?: () => string;
  retryLoad?: () => void;
  showRewarded?: (requestId: string) => void;
  showInterstitial?: (requestId: string) => void;
  setBannerVisible?: (visible: boolean) => void;
}

function getNativeAdsBridge(): AndroidNativeAdsBridge | undefined {
  if (typeof window === 'undefined') return undefined;
  const win = window as unknown as {
    AndroidUnityAds?: AndroidNativeAdsBridge;
    AndroidAdMob?: AndroidNativeAdsBridge;
  };
  return win.AndroidUnityAds || win.AndroidAdMob;
}

export function isNativeAndroidAdMobAvailable(): boolean {
  const bridge = getNativeAdsBridge();
  return Boolean(bridge?.isAvailable?.());
}

export function getNativeAdDiagnostic(): string | null {
  const bridge = getNativeAdsBridge();
  if (!bridge?.isAvailable?.() || !bridge.getStatus) return null;
  try {
    return bridge.getStatus() || null;
  } catch {
    return null;
  }
}

export function retryNativeAdsLoad(): void {
  const bridge = getNativeAdsBridge();
  if (!bridge?.isAvailable?.() || !bridge.retryLoad) return;
  try {
    bridge.retryLoad();
  } catch {
    // ignore bridge errors
  }
}

export function setNativeBannerVisible(visible: boolean): void {
  const bridge = getNativeAdsBridge();
  if (!bridge?.isAvailable?.() || !bridge.setBannerVisible) return;
  bridge.setBannerVisible(visible);
}

export function subscribeNativeBannerHeight(onHeightChange: (heightDp: number) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const win = window as unknown as {
    __onNativeBannerHeight?: (heightDp: number) => void;
  };
  win.__onNativeBannerHeight = (heightDp: number) => {
    onHeightChange(Math.max(0, Number(heightDp) || 0));
  };
  return () => {
    if (win.__onNativeBannerHeight) {
      delete win.__onNativeBannerHeight;
    }
  };
}

export function triggerNativeAndroidAd(
  mode: 'rewarded' | 'interstitial',
  onResult: (completed: boolean, reason: string) => void
): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as unknown as {
    __onNativeAdMobResult?: (requestId: string, completed: boolean, reason: string) => void;
    __nativeAdCallbacks?: Record<string, (completed: boolean, reason: string) => void>;
  };
  const bridge = getNativeAdsBridge();
  if (!bridge?.isAvailable?.()) return false;

  const requestId = `ad_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  if (!win.__nativeAdCallbacks) win.__nativeAdCallbacks = {};
  win.__nativeAdCallbacks[requestId] = onResult;

  if (!win.__onNativeAdMobResult) {
    win.__onNativeAdMobResult = (id: string, completed: boolean, reason: string) => {
      const cb = win.__nativeAdCallbacks?.[id];
      if (cb && win.__nativeAdCallbacks) {
        delete win.__nativeAdCallbacks[id];
        cb(completed, reason);
      }
    };
  }

  if (mode === 'rewarded' && bridge.showRewarded) {
    bridge.showRewarded(requestId);
    return true;
  }
  if (mode === 'interstitial' && bridge.showInterstitial) {
    bridge.showInterstitial(requestId);
    return true;
  }
  return false;
}

