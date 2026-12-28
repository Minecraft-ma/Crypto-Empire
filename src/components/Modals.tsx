import React, { useEffect, useRef, useState } from 'react';
import { Clock, Cloud, Download, HelpCircle, LogOut, PlaySquare, RefreshCw, Tv, X } from 'lucide-react';
import {
  getNativeAdDiagnostic,
  retryNativeAdsLoad,
  REWARDED_PLACEMENTS,
  triggerNativeAndroidAd,
  UNITY_ADS_CONFIG,
  type AdRewardPlacement,
} from '../game/admob';
import type { CloudWithdrawalDoc } from '../game/cloudRepository';
import { FLOORS } from '../game/data';
import { formatDuration, formatNumber, formatRate } from '../game/format';
import type { GameState, OfflineEarningsReport, RuntimeConfig } from '../game/types';
import type { ApkUpdateInfo } from '../game/updater';
import { CoinIcon } from './CryptoIcons';
import { PWAInstallButton } from './PWAInstallButton';

/* ---------------- OFFLINE EARNINGS MODAL ---------------- */
export const OfflineEarningsModal: React.FC<{
  report: OfflineEarningsReport;
  onClaim: (doubled: boolean) => void;
}> = ({ report, onClaim }) => {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Offline Earnings"
    >
      <div className="w-full max-w-md pixel-panel-gold p-5 space-y-4 shadow-2xl">
        <div className="flex items-center gap-2.5">
          <Clock className="w-5 h-5 text-[#F5A623]" />
          <h2 className="font-display font-bold text-base sm:text-xl text-[#FFE29A]">
            {report.wasClockAnomaly ? 'Clock Check Triggered' : 'Welcome Back, Miner'}
          </h2>
        </div>

        {report.wasClockAnomaly ? (
          <p className="text-sm text-[#D5C9B8] leading-relaxed">{report.anomalyReason}</p>
        ) : (
          <div className="space-y-3">
            <div className="p-4 rounded bg-[#171310] border border-[#3E352D] text-center space-y-1">
              <div className="text-xs text-[#A89D8E]">
                Away for {formatDuration(report.elapsedSec)} (capped at {report.capHours}h)
              </div>
              <div className="flex items-center justify-center gap-2 pt-1">
                <CoinIcon className="w-6 h-6" />
                <span className="font-mono-num text-3xl font-bold text-[#FFE29A]">
                  +{formatNumber(report.totalEarnings)}
                </span>
              </div>
              <div className="text-xs text-[#34D399]">
                Bonus Multiplier: {report.bonusMultiplier.toFixed(2)}x
              </div>
            </div>

            {Object.keys(report.cryptoEarned).length > 0 && (
              <div className="text-xs text-[#C7BCAA] flex flex-wrap gap-2 justify-center">
                {Object.entries(report.cryptoEarned).map(([sym, amt]) => (
                  <span key={sym} className="font-mono-num">
                    +{amt.toFixed(3)} {sym}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2 pt-1">
          <button
            type="button"
            onClick={() => onClaim(false)}
            className="game-btn flex-1 h-10 rounded bg-[#F5A623] hover:bg-[#FFB83D] text-[#1C140A] text-sm font-bold"
          >
            {report.wasClockAnomaly ? 'Continue' : 'Claim'}
          </button>
          {!report.wasClockAnomaly && report.totalEarnings > 0 && (
            <button
              type="button"
              onClick={() => onClaim(true)}
              className="game-btn flex-1 h-10 rounded bg-[#273647] hover:bg-[#33465C] border border-[#38BDF8]/60 text-[#BAE6FD] text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <PlaySquare className="w-4 h-4" />
              <span>Watch Ad · 2x Claim</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/* ---------------- ADMOB SPONSORED BREAK MODAL ---------------- */
export const AdMobModal: React.FC<{
  mode: 'rewarded' | 'interstitial';
  placement?: AdRewardPlacement;
  runtimeConfig: RuntimeConfig | null;
  onComplete: () => void;
  onSkip: () => void;
}> = ({ mode, placement, runtimeConfig: _runtimeConfig, onComplete, onSkip }) => {
  const spec = placement ? REWARDED_PLACEMENTS[placement] : undefined;
  const totalSec = mode === 'rewarded' ? spec?.durationSec ?? 5 : 3;
  const [secondsLeft, setSecondsLeft] = useState(totalSec);
  const [nativeActive, setNativeActive] = useState(false);
  const [nativeStatus, setNativeStatus] = useState<string | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const onSkipRef = useRef(onSkip);
  onSkipRef.current = onSkip;

  useEffect(() => {
    let cancelled = false;
    const launchedNative = triggerNativeAndroidAd(mode, (completed, reason) => {
      if (cancelled) return;
      setNativeActive(false);
      if (completed) {
        onCompleteRef.current();
      } else if (reason.startsWith('not_ready')) {
        const detail = reason.includes(':') ? reason.split(':').slice(1).join(':') : '';
        setNativeStatus(detail || getNativeAdDiagnostic() || 'Loading Unity ad...');
      } else {
        onSkipRef.current();
      }
    });
    if (launchedNative) {
      setNativeActive(true);
    }
    return () => {
      cancelled = true;
    };
  }, [mode, placement]);

  useEffect(() => {
    setSecondsLeft(totalSec);
    if (nativeActive) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [totalSec, placement, mode, nativeActive]);

  const ready = secondsLeft === 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Sponsored Advertisement"
    >
      <div className="w-full max-w-lg pixel-panel-blue overflow-hidden shadow-2xl">
        <div className="px-4 py-2.5 bg-[#11151A] border-b border-[#2D3748] flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 text-[#CBD5E0]">
            <Tv className="w-4 h-4 text-[#38BDF8]" />
            <span className="font-semibold">
              Sponsored {mode === 'rewarded' ? 'Reward Video' : 'Intermission'}
            </span>
          </div>
          <span className="font-mono-num text-[#94A3B8]">
            {ready ? 'Complete' : `${secondsLeft}s`}
          </span>
        </div>

        <div className="p-6 text-center space-y-3">
          <div className="font-display font-extrabold text-2xl sm:text-3xl text-[#F5F0E6] tracking-wide">
            {mode === 'rewarded' ? spec?.label ?? 'Reward Boost' : 'Sponsor Break'}
          </div>
          <p className="text-sm text-[#B8C4D4] max-w-sm mx-auto leading-relaxed">
            {mode === 'rewarded'
              ? spec?.rewardSummary
              : 'Short break between mining runs. Upgrade to Ad-Free Empire Pass to disable break ads.'}
          </p>
          <div className="text-[10px] font-pixel text-[#7E8EA3] pt-1">
            Unity Ads · Game {UNITY_ADS_CONFIG.gameId} ·{' '}
            {mode === 'rewarded'
              ? UNITY_ADS_CONFIG.rewardedPlacementId
              : UNITY_ADS_CONFIG.interstitialPlacementId}
          </div>
          {nativeStatus && (
            <div className="text-[10px] font-mono-num text-[#FBBF24] bg-[#1A130C]/90 border border-[#6E5120] px-2.5 py-1 inline-block">
              {nativeStatus}
            </div>
          )}
        </div>

        <div className="px-6 pb-2">
          <div className="h-1.5 bg-[#0F1318] rounded overflow-hidden">
            <div
              className="h-full bg-[#38BDF8] transition-[width] duration-1000 linear"
              style={{ width: `${((totalSec - secondsLeft) / Math.max(1, totalSec)) * 100}%` }}
            />
          </div>
        </div>

        <div className="px-6 py-4 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onSkip}
            className="game-btn px-4 h-9 rounded bg-[#2D3540] hover:bg-[#3A4452] text-[#CBD5E0] text-xs font-semibold"
          >
            {mode === 'rewarded' ? (ready ? 'Close' : 'Skip (No Reward)') : 'Close'}
          </button>

          <button
            type="button"
            data-testid="admob-claim-button"
            disabled={!ready}
            onClick={onComplete}
            className={`game-btn px-5 h-9 rounded text-xs font-bold ${
              ready
                ? 'bg-[#34D399] hover:bg-[#4ADE80] text-[#062C1E]'
                : 'bg-[#252B33] text-[#7E8EA3]'
            }`}
          >
            {ready
              ? mode === 'rewarded'
                ? 'Claim Reward'
                : 'Continue to Mine'
              : `Please wait ${secondsLeft}s`}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ---------------- SETTINGS MODAL ---------------- */
export const SettingsModal: React.FC<{
  state: GameState;
  userEmail: string | null;
  cloudStatus: string;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<GameState['settings']>) => void;
  onResetSave: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onSyncNow: () => void;
  onExportBackup: () => void;
  onReplayTutorial: () => void;
  appVersion: string;
  onCheckUpdates: () => void;
}> = ({
  state,
  userEmail,
  cloudStatus,
  onClose,
  onUpdateSettings,
  onResetSave,
  onSignIn,
  onSignOut,
  onSyncNow,
  onExportBackup,
  onReplayTutorial,
  appVersion,
  onCheckUpdates,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const [adDiag, setAdDiag] = useState<string | null>(() => getNativeAdDiagnostic());

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
    >
      <div className="w-full max-w-md max-h-[85dvh] overflow-y-auto pixel-panel p-4 sm:p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-bold text-base sm:text-xl text-[#F5F0E6]">Settings</h2>
          <button
            type="button"
            aria-label="Close settings"
            onClick={onClose}
            className="w-8 h-8 rounded bg-[#302822] hover:bg-[#3E342C] flex items-center justify-center text-[#D8CEC0]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-sm">
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-[#E5DAC8]">Sound Effects</span>
            <input
              type="checkbox"
              checked={state.settings.sfxEnabled}
              onChange={(e) => onUpdateSettings({ sfxEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#F5A623]"
            />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-[#E5DAC8]">Underground Ambience</span>
            <input
              type="checkbox"
              checked={state.settings.musicEnabled}
              onChange={(e) => onUpdateSettings({ musicEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#F5A623]"
            />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-[#E5DAC8]">Compact Numbers (1.2K, 3.4M)</span>
            <input
              type="checkbox"
              checked={state.settings.compactNumbers}
              onChange={(e) => onUpdateSettings({ compactNumbers: e.target.checked })}
              className="w-4 h-4 accent-[#F5A623]"
            />
          </label>

          <div className="pt-2 border-t border-[#3A322B] space-y-2">
            <div className="text-xs font-semibold text-[#B4A796]">HUD Frame Theme</div>
            <div className="flex items-center gap-2">
              {(['industrial', 'obsidian', 'brass'] as const).map((t) => {
                const owned = state.ownedCosmetics.includes(t);
                const active = state.settings.activeTheme === t;
                return (
                  <button
                    key={t}
                    type="button"
                    disabled={!owned}
                    onClick={() => onUpdateSettings({ activeTheme: t })}
                    className={`px-3 py-1.5 rounded text-xs font-semibold capitalize ${
                      active
                        ? 'bg-[#F5A623] text-[#1C140A]'
                        : owned
                        ? 'bg-[#332C25] text-[#E5DAC8]'
                        : 'bg-[#26211D] text-[#7D7265]'
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-[#3A322B] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold text-[#B4A796] flex items-center gap-1.5">
                <Cloud className="w-3.5 h-3.5 text-[#8BF03B]" />
                <span>Cloud Account</span>
              </div>
              <span className="text-[10px] font-pixel text-[#8BF03B]">{cloudStatus}</span>
            </div>

            {userEmail ? (
              <div className="p-2.5 bg-[#181411] border border-[#3E352D] flex flex-col gap-2">
                <div className="text-xs text-[#FFF9E6] truncate">{userEmail}</div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onSyncNow}
                    className="game-btn btn-lime flex-1 h-8 text-[10px] font-pixel font-bold"
                  >
                    SYNC NOW
                  </button>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="game-btn px-3 h-8 rounded bg-[#332C25] hover:bg-[#443B32] text-[10px] font-pixel text-[#E5DAC8] flex items-center gap-1"
                  >
                    <LogOut className="w-3 h-3" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="game-btn btn-sky w-full h-9 text-[10px] font-pixel font-bold flex items-center justify-center gap-1.5"
              >
                <Cloud className="w-3.5 h-3.5" />
                <span>SIGN IN WITH GOOGLE</span>
              </button>
            )}
          </div>

          <div className="pt-2 border-t border-[#3A322B] space-y-2">
            <PWAInstallButton className="w-full" />

            <button
              type="button"
              data-testid="check-updates-button"
              onClick={onCheckUpdates}
              className="game-btn btn-sky w-full h-9 text-[10px] font-pixel font-bold flex items-center justify-between px-3 gap-1.5"
            >
              <span className="flex items-center gap-1.5">
                <RefreshCw className="w-3.5 h-3.5" />
                <span>CHECK FOR UPDATES</span>
              </span>
              <span className="text-[9px] opacity-85">v{appVersion}</span>
            </button>

            {adDiag && (
              <div className="p-2 bg-[#181411] border border-[#3E352D] space-y-1.5 text-[10px] font-mono-num text-[#BAE6FD] break-words">
                <div>Unity Ads: {adDiag}</div>
                <button
                  type="button"
                  onClick={() => {
                    retryNativeAdsLoad();
                    window.setTimeout(() => setAdDiag(getNativeAdDiagnostic()), 800);
                  }}
                  className="game-btn btn-cream px-2 py-1 text-[9px] font-pixel font-bold"
                >
                  RELOAD ADS
                </button>
              </div>
            )}

            <button
              type="button"
              data-testid="replay-tutorial-button"
              onClick={onReplayTutorial}
              className="game-btn btn-gold w-full h-9 text-[10px] font-pixel font-bold flex items-center justify-center gap-1.5"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>REPLAY TUTORIAL</span>
            </button>

            <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onExportBackup}
              className="game-btn px-3 h-8 rounded bg-[#2D2620] hover:bg-[#3A312A] border border-[#4A4035] text-xs font-semibold text-[#FFE29A] flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Save</span>
            </button>

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="game-btn px-3 h-8 rounded bg-[#3B201E] hover:bg-[#4F2926] text-xs font-semibold text-[#FCA5A5]"
              >
                Reset Save
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setConfirmReset(false);
                  onResetSave();
                }}
                className="game-btn px-3 h-8 rounded bg-[#DC2626] hover:bg-[#EF4444] text-xs font-bold text-white"
              >
                Confirm Wipe
              </button>
            )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ---------------- STATISTICS MODAL ---------------- */
export const StatsModal: React.FC<{
  state: GameState;
  onClose: () => void;
}> = ({ state, onClose }) => {
  const unlocked = FLOORS.filter((f) => state.floors[f.id]?.unlocked).length;
  const rows: [string, string][] = [
    ['Lifetime Coins', formatNumber(state.lifetimeCoins)],
    ['Current Run Coins', formatNumber(state.runCoinsEarned)],
    ['Highest Output / Sec', formatRate(state.stats.highestCoinsPerSec)],
    ['Floors Unlocked', `${unlocked} / ${FLOORS.length}`],
    ['Upgrades Purchased', formatNumber(state.stats.totalUpgradesBought)],
    ['Manual Bay Taps', formatNumber(state.stats.totalTaps)],
    ['Crypto Exchanges', formatNumber(state.stats.totalCryptoExchanged)],
    ['Research Completed', `${state.stats.totalResearchCompleted}`],
    ['Prestige Resets', `${state.stats.totalPrestigeCount}`],
    ['Offline Coins Claimed', formatNumber(state.stats.totalOfflineCollected)],
    ['Unity Rewarded Ads', `${state.admob.rewardedAdsWatched}`],
    ['Time Played', formatDuration(state.stats.totalTimePlayedSec)],
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Statistics"
    >
      <div className="w-full max-w-md max-h-[85dvh] overflow-y-auto pixel-panel p-4 sm:p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-bold text-base sm:text-xl text-[#F5F0E6]">Statistics</h2>
          <button
            type="button"
            aria-label="Close statistics"
            onClick={onClose}
            className="w-8 h-8 rounded bg-[#302822] hover:bg-[#3E342C] flex items-center justify-center text-[#D8CEC0]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          {rows.map(([label, val]) => (
            <div key={label} className="p-2.5 rounded bg-[#181411] border border-[#332C25]">
              <div className="text-[#9E9283]">{label}</div>
              <div className="font-mono-num text-sm font-bold text-[#F5F0E6] mt-0.5">{val}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ---------------- SAT CASH OUT WALLET MODAL ---------------- */
export const CashOutModal: React.FC<{
  state: GameState;
  nowMs: number;
  isSignedIn: boolean;
  cloudWithdrawals: CloudWithdrawalDoc[];
  runtimeConfig: RuntimeConfig | null;
  onSignIn: () => void;
  onClose: () => void;
  onWatchSatAd: () => void;
  onRequestWithdraw: (
    method: 'PayPal' | 'SEPA EUR' | 'Bitcoin',
    address: string
  ) => void;
}> = ({
  state,
  nowMs,
  isSignedIn,
  cloudWithdrawals,
  runtimeConfig,
  onSignIn,
  onClose,
  onWatchSatAd,
  onRequestWithdraw,
}) => {
  const [method, setMethod] = useState<'PayPal' | 'SEPA EUR' | 'Bitcoin'>('PayPal');
  const [address, setAddress] = useState('');
  const minSat = runtimeConfig?.minWithdrawSat ?? 50_000;
  const satUnitEur = runtimeConfig?.satValueEur ?? 0.0001;
  const satValEur = state.satPoints * satUnitEur;
  const pct = Math.min(100, (state.satPoints / minSat) * 100);
  const canWithdraw = state.satPoints >= minSat;
  const satCdLeft = Math.max(0, state.boosts.satDropCooldownUntil - nowMs);
  const payoutsLive = Boolean(runtimeConfig?.payoutsLive);

  const historyRows = isSignedIn
    ? cloudWithdrawals.map((r) => ({
        id: r.id,
        method: r.method,
        amountEur: r.amountEur,
        status: r.status,
      }))
    : state.withdrawHistory.map((r) => ({
        id: r.id,
        method: r.method,
        amountEur: r.amountEur,
        status: r.status,
      }));

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="SAT Reward Wallet"
    >
      <div className="w-full max-w-md max-h-[88dvh] overflow-y-auto pixel-panel-gold p-4 sm:p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display font-bold text-sm sm:text-base text-[#FFE899]">
            CASH OUT WALLET
          </h2>
          <button
            type="button"
            aria-label="Close cash out wallet"
            onClick={onClose}
            className="game-btn btn-cream w-8 h-8 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Balance Card */}
        <div className="p-3.5 pixel-panel-dark text-center space-y-1.5">
          <div className="text-[10px] font-pixel text-[#A3FF52]">
            1 SAT = €{satUnitEur.toFixed(4)} · MIN WITHDRAW = €5.00 ({minSat.toLocaleString()} SAT)
          </div>
          <div className="font-mono-num text-3xl sm:text-4xl font-bold text-[#FFE899]">
            {formatNumber(state.satPoints)} SAT
          </div>
          <div className="font-mono-num text-xl text-[#8BF03B]">
            ≈ €{satValEur.toFixed(4)}
          </div>
          <div className="w-full h-3 bg-[#140E08] border border-[#6E5120] overflow-hidden mt-2">
            <div className="h-full bg-[#8BF03B]" style={{ width: `${Math.max(2, pct)}%` }} />
          </div>
          <div className="text-[10px] font-pixel text-[#E2D7C3]">
            {pct.toFixed(2)}% toward €5.00 threshold
          </div>
        </div>

        {/* Clear Production Payout Status Notice */}
        <div className="p-2.5 bg-[#2A1D12] border-2 border-[#B8700E] text-[10px] text-[#FFE29A] leading-snug">
          {payoutsLive ? (
            <>
              <strong>Live Payouts Active:</strong> Verified withdrawal requests are queued for
              automated settlement.
            </>
          ) : (
            <>
              <strong>Manual Review Queue:</strong> Requests save securely to your cloud ledger
              with status <span className="font-mono-num">pending_review</span>. Automated EUR
              payouts activate once a payout provider key is configured on the server.
            </>
          )}
        </div>

        {!isSignedIn && (
          <button
            type="button"
            onClick={onSignIn}
            className="game-btn btn-sky w-full h-9 text-[10px] font-pixel font-bold flex items-center justify-center gap-1.5"
          >
            <Cloud className="w-3.5 h-3.5" />
            <span>SIGN IN TO SYNC LEDGER TO CLOUD</span>
          </button>
        )}

        {/* Quick Earn Button */}
        <button
          type="button"
          disabled={satCdLeft > 0}
          onClick={onWatchSatAd}
          className={`game-btn w-full h-10 text-[10px] sm:text-xs font-pixel font-bold flex items-center justify-center gap-2 ${
            satCdLeft > 0 ? 'bg-[#5A4E43] text-[#DFD5C7]' : 'btn-lime'
          }`}
        >
          <PlaySquare className="w-4 h-4 shrink-0" />
          <span>
            {satCdLeft > 0
              ? `SAT DROP COOLDOWN (${formatDuration(Math.ceil(satCdLeft / 1000))})`
              : 'WATCH AD · EARN +25 SAT (€0.0025)'}
          </span>
        </button>

        {/* Withdrawal Request Form */}
        <div className="space-y-2.5 pt-1 border-t-2 border-[#6B4F20]">
          <div className="text-[10px] font-pixel text-[#FFF9E6]">WITHDRAWAL METHOD</div>
          <div className="grid grid-cols-3 gap-1.5">
            {(['PayPal', 'SEPA EUR', 'Bitcoin'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMethod(m)}
                className={`py-2 px-1 text-[9px] font-pixel font-bold border-2 border-[#171007] ${
                  method === m ? 'bg-[#FFE066] text-[#221404]' : 'bg-[#2B2219] text-[#E5DAC8]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder={
              method === 'Bitcoin'
                ? 'BTC wallet address'
                : method === 'SEPA EUR'
                ? 'SEPA IBAN'
                : 'PayPal account email'
            }
            className="w-full h-9 px-3 bg-[#1A130C] border-2 border-[#6B4F20] text-xs text-[#FFF9E6] placeholder-[#8E8272] focus:outline-none focus:border-[#FFE066]"
          />
          <button
            type="button"
            disabled={!canWithdraw}
            onClick={() => {
              onRequestWithdraw(method, address);
              setAddress('');
            }}
            className={`game-btn w-full h-10 text-xs font-pixel font-bold ${
              canWithdraw ? 'btn-gold' : 'bg-[#5A4E43] text-[#DFD5C7]'
            }`}
          >
            {canWithdraw ? 'SUBMIT €5.00+ WITHDRAWAL' : 'LOCKED · NEED 50,000 SAT (€5.00)'}
          </button>
        </div>

        {/* History */}
        {historyRows.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t-2 border-[#6B4F20]">
            <div className="text-[10px] font-pixel text-[#FFE29A]">
              {isSignedIn ? 'CLOUD WITHDRAWAL LEDGER' : 'RECENT REQUESTS'}
            </div>
            {historyRows.slice(0, 5).map((req) => (
              <div
                key={req.id}
                className="flex items-center justify-between text-[10px] bg-[#1F1710] px-2.5 py-1.5 border border-[#4D3B22]"
              >
                <span className="text-[#E2D7C3] truncate">{req.method}</span>
                <span className="font-mono-num text-[#8BF03B]">
                  €{req.amountEur.toFixed(2)} · {req.status.replace('_', ' ')}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

/* ---------------- APK UPDATE MODAL ---------------- */
export const UpdateAvailableModal: React.FC<{
  info: ApkUpdateInfo;
  onDownload: () => void;
  onClose: () => void;
}> = ({ info, onDownload, onClose }) => {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Update Available"
    >
      <div className="w-full max-w-sm pixel-panel-gold p-4 sm:p-5 space-y-3 shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <RefreshCw className="w-4 h-4 text-[#8BF03B]" />
            <h2 className="font-display text-sm text-[#FFE29A]">UPDATE READY</h2>
          </div>
          <button
            type="button"
            aria-label="Close update modal"
            onClick={onClose}
            className="game-btn btn-cream w-7 h-7 flex items-center justify-center"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <p className="text-xs font-pixel text-[#FFF9E6] leading-relaxed">
          A newer Crypto Empire version is available (v{info.remoteVersion}). Your saved empire and SAT balance stay safe when you update.
        </p>

        <div className="px-3 py-2 bg-[#1A130C] border border-[#8A6424] flex items-center justify-between text-[10px] font-pixel text-[#FFE29A]">
          <span>Installed: v{info.currentVersion}</span>
          <span className="text-[#8BF03B]">New: v{info.remoteVersion}</span>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="game-btn btn-cream flex-1 h-9 text-[10px] font-pixel font-bold"
          >
            LATER
          </button>
          <button
            type="button"
            onClick={onDownload}
            className="game-btn btn-lime flex-1 h-9 text-[10px] font-pixel font-bold flex items-center justify-center gap-1"
          >
            <Download className="w-3.5 h-3.5" />
            <span>UPDATE NOW</span>
          </button>
        </div>
      </div>
    </div>
  );
};

