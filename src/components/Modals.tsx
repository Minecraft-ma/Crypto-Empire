import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Clock,
  Cloud,
  Download,
  Globe,
  HelpCircle,
  Lock,
  LogOut,
  PlaySquare,
  RefreshCw,
  ScrollText,
  ShieldCheck,
  Tv,
  Upload,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import {
  getNativeAdDiagnostic,
  retryNativeAdsLoad,
  REWARDED_PLACEMENTS,
  triggerNativeAndroidAd,
  UNITY_ADS_CONFIG,
  type AdRewardPlacement,
} from '../game/admob';
import { getLocalizedChangelog } from '../game/changelog';
import type { CloudWithdrawalDoc } from '../game/cloudRepository';
import { FLOORS } from '../game/data';
import { formatDuration, formatNumber, formatRate } from '../game/format';
import { LANGUAGE_LABELS, type SupportedLanguage, t } from '../game/i18n';
import type { GameState, OfflineEarningsReport, RuntimeConfig } from '../game/types';
import type { ApkUpdateInfo, UpdateCheckState } from '../game/updater';
import {
  computeZbdMsats,
  formatZbdDestinationLabel,
  validateZbdDestination,
} from '../game/zbd';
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
  onImportBackup: (rawJson: string) => void;
  onReplayTutorial: () => void;
  appVersion: string;
  isNativeAndroid: boolean;
  updateCheckState: UpdateCheckState;
  onCheckUpdates: () => void;
  onStartUpdateDownload: (info: ApkUpdateInfo) => void;
  onOpenChangelog: () => void;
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
  onImportBackup,
  onReplayTutorial,
  appVersion,
  isNativeAndroid,
  updateCheckState,
  onCheckUpdates,
  onStartUpdateDownload,
  onOpenChangelog,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const [adDiag, setAdDiag] = useState<string | null>(() => getNativeAdDiagnostic());
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const lang = state.settings.language || 'auto';
  const themeGemPrices: Record<'industrial' | 'obsidian' | 'brass', number> = {
    industrial: 0,
    obsidian: 350,
    brass: 500,
  };
  const anyThemeLocked =
    !state.ownedCosmetics.includes('obsidian') || !state.ownedCosmetics.includes('brass');

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
    >
      <div className="w-full max-w-md max-h-[85dvh] overflow-y-auto pixel-panel p-4 sm:p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-bold text-base sm:text-xl text-[#F5F0E6]">
            {t(lang, 'settings_title')}
          </h2>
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
            <span className="text-[#E5DAC8]">{t(lang, 'sound_effects')}</span>
            <input
              type="checkbox"
              checked={state.settings.sfxEnabled}
              onChange={(e) => onUpdateSettings({ sfxEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#F5A623]"
            />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-[#E5DAC8]">{t(lang, 'underground_ambience')}</span>
            <input
              type="checkbox"
              checked={state.settings.musicEnabled}
              onChange={(e) => onUpdateSettings({ musicEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#F5A623]"
            />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-[#E5DAC8]">{t(lang, 'compact_numbers')}</span>
            <input
              type="checkbox"
              checked={state.settings.compactNumbers}
              onChange={(e) => onUpdateSettings({ compactNumbers: e.target.checked })}
              className="w-4 h-4 accent-[#F5A623]"
            />
          </label>

          {/* Language / Auto-Translation Selector */}
          <div className="pt-2 border-t border-[#3A322B] flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#B4A796] flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>{t(lang, 'language_label')}</span>
            </span>
            <select
              aria-label="Language"
              value={lang}
              onChange={(e) =>
                onUpdateSettings({ language: e.target.value as SupportedLanguage })
              }
              className="h-8 px-2.5 rounded bg-[#181411] border border-[#4A4035] text-xs font-semibold text-[#FFF9E6] focus:outline-none focus:border-[#F5A623]"
            >
              {(Object.keys(LANGUAGE_LABELS) as SupportedLanguage[]).map((code) => (
                <option key={code} value={code}>
                  {LANGUAGE_LABELS[code]}
                </option>
              ))}
            </select>
          </div>

          <div className="pt-2 border-t border-[#3A322B] space-y-2">
            <div className="text-xs font-semibold text-[#B4A796]">
              {t(lang, 'hud_theme_label')}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {(['industrial', 'obsidian', 'brass'] as const).map((themeKey) => {
                const owned = state.ownedCosmetics.includes(themeKey);
                const active = state.settings.activeTheme === themeKey;
                const price = themeGemPrices[themeKey];
                return (
                  <button
                    key={themeKey}
                    type="button"
                    disabled={!owned}
                    onClick={() => onUpdateSettings({ activeTheme: themeKey })}
                    className={`px-3 py-1.5 rounded text-xs font-semibold capitalize border transition-colors ${
                      active
                        ? 'bg-[#F5A623] text-[#1C140A] border-[#FFE29A]'
                        : owned
                        ? 'bg-[#332C25] hover:bg-[#423930] text-[#E5DAC8] border-[#52463A]'
                        : 'bg-[#211C18] text-[#8E8172] border-[#332B24] cursor-not-allowed'
                    }`}
                  >
                    {themeKey}
                    {!owned ? ` (${price}g)` : ''}
                  </button>
                );
              })}
            </div>
            {anyThemeLocked && (
              <div className="text-[11px] text-[#B8AC99] leading-snug">
                {t(lang, 'hud_theme_locked_hint')}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-[#3A322B] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold text-[#B4A796] flex items-center gap-1.5">
                <Cloud className="w-3.5 h-3.5 text-[#8BF03B]" />
                <span>{t(lang, 'cloud_account')}</span>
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
                    {t(lang, 'sync_now')}
                  </button>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="game-btn px-3 h-8 rounded bg-[#332C25] hover:bg-[#443B32] text-[10px] font-pixel text-[#E5DAC8] flex items-center gap-1"
                  >
                    <LogOut className="w-3 h-3" />
                    <span>{t(lang, 'sign_out')}</span>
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
                <span>{t(lang, 'sign_in_google')}</span>
              </button>
            )}
          </div>

          <div className="pt-2 border-t border-[#3A322B] space-y-2.5">
            <PWAInstallButton className="w-full" />

            <div className="p-2.5 bg-[#181411] border border-[#3E352D] space-y-2">
              <div className="flex items-center justify-between gap-2 text-[10px] font-pixel">
                <span className="text-[#B8AC99]">
                  {isNativeAndroid ? 'ANDROID APK' : 'WEB / PWA'} · v{appVersion}
                </span>
                {updateCheckState.checkedAtMs && (
                  <span className="text-[#8E8172]">
                    {new Date(updateCheckState.checkedAtMs).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                )}
              </div>

              <button
                type="button"
                data-testid="check-updates-button"
                disabled={updateCheckState.status === 'checking'}
                onClick={onCheckUpdates}
                className="game-btn btn-sky w-full h-9 text-[10px] font-pixel font-bold flex items-center justify-center gap-1.5 disabled:opacity-70"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${
                    updateCheckState.status === 'checking' ? 'animate-spin' : ''
                  }`}
                />
                <span>
                  {updateCheckState.status === 'checking'
                    ? t(lang, 'check_updates_checking')
                    : t(lang, 'check_updates')}
                </span>
              </button>

              {updateCheckState.message && (
                <div
                  className={`text-[11px] leading-snug px-2 py-1.5 rounded border ${
                    updateCheckState.status === 'update_available'
                      ? 'bg-[#122616] border-[#34D399]/60 text-[#86EFAC]'
                      : updateCheckState.status === 'up_to_date'
                      ? 'bg-[#152019] border-[#2E593D] text-[#A7F3D0]'
                      : updateCheckState.status === 'error'
                      ? 'bg-[#2B1515] border-[#DC2626]/60 text-[#FCA5A5]'
                      : 'bg-[#161E29] border-[#33465C] text-[#BAE6FD]'
                  }`}
                >
                  {updateCheckState.message}
                </div>
              )}

              {updateCheckState.status === 'update_available' && updateCheckState.updateInfo && (
                <button
                  type="button"
                  onClick={() => onStartUpdateDownload(updateCheckState.updateInfo!)}
                  className="game-btn btn-lime w-full h-9 text-[10px] font-pixel font-bold flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>
                    {t(lang, 'update_install_now')} (v{updateCheckState.updateInfo.remoteVersion})
                  </span>
                </button>
              )}

              <div className="text-[10px] text-[#9E9283] flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-[#8BF03B] shrink-0" />
                <span>{t(lang, 'save_protected_hint')}</span>
              </div>

              <button
                type="button"
                data-testid="open-changelog-button"
                onClick={onOpenChangelog}
                className="game-btn btn-cream w-full h-8 text-[10px] font-pixel font-bold flex items-center justify-center gap-1.5"
              >
                <ScrollText className="w-3.5 h-3.5" />
                <span>{t(lang, 'changelog_btn')}</span>
              </button>
            </div>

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
              <span>{t(lang, 'replay_tutorial')}</span>
            </button>

            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                  if (typeof reader.result === 'string') {
                    onImportBackup(reader.result);
                  }
                };
                reader.readAsText(file);
              }}
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onExportBackup}
                  className="game-btn px-2.5 h-8 rounded bg-[#2D2620] hover:bg-[#3A312A] border border-[#4A4035] text-xs font-semibold text-[#FFE29A] flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t(lang, 'export_save')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => importInputRef.current?.click()}
                  className="game-btn px-2.5 h-8 rounded bg-[#222B35] hover:bg-[#2D3947] border border-[#3E4F61] text-xs font-semibold text-[#BAE6FD] flex items-center gap-1"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{t(lang, 'import_save')}</span>
                </button>
              </div>

              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="game-btn px-3 h-8 rounded bg-[#3B201E] hover:bg-[#4F2926] text-xs font-semibold text-[#FCA5A5]"
                >
                  {t(lang, 'reset_save')}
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
                  {t(lang, 'confirm_wipe')}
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

/* ---------------- REAL-WORLD FINTECH EUR / CRYPTO PAYOUT PORTAL ---------------- */
type PayoutMethod = 'ZBD' | 'PayPal' | 'SEPA EUR' | 'Bitcoin';

function validateDestination(method: PayoutMethod, raw: string): {
  valid: boolean;
  normalized: string;
  hint: string;
  zbdKind?: 'gamertag' | 'ln_address' | null;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, normalized: '', hint: '' };
  }
  if (method === 'ZBD') {
    const res = validateZbdDestination(trimmed);
    return {
      valid: res.valid,
      normalized: res.normalized,
      hint: res.hint,
      zbdKind: res.kind,
    };
  }
  if (method === 'PayPal') {
    const ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
    return {
      valid: ok,
      normalized: trimmed.toLowerCase(),
      hint: ok ? 'Verified PayPal email format' : 'Enter a valid PayPal email address (e.g. name@domain.com)',
    };
  }
  if (method === 'SEPA EUR') {
    const compact = trimmed.replace(/\s+/g, '').toUpperCase();
    const ok = /^[A-Z]{2}\d{2}[A-Z0-9]{11,26}$/.test(compact);
    return {
      valid: ok,
      normalized: compact,
      hint: ok ? `Valid IBAN (${compact.slice(0, 4)} •••• ${compact.slice(-4)})` : 'Enter a valid European IBAN (e.g. FR76 3000 6000 0112 3456 7890 189)',
    };
  }
  const ok = /^(1|3)[a-km-zA-HJ-NP-Z1-9]{25,34}$|^bc1[a-z0-9]{25,62}$/.test(trimmed);
  return {
    valid: ok,
    normalized: trimmed,
    hint: ok ? 'Valid Bitcoin mainnet address' : 'Enter a valid BTC address starting with bc1, 1, or 3',
  };
}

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
    method: PayoutMethod,
    address: string
  ) => Promise<boolean> | boolean | void;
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
  const [method, setMethod] = useState<PayoutMethod>('ZBD');
  const [address, setAddress] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const lang = state.settings.language || 'auto';
  const minSat = runtimeConfig?.minWithdrawSat ?? 50_000;
  const satUnitEur = runtimeConfig?.satValueEur ?? 0.0001;
  const satValEur = state.satPoints * satUnitEur;
  const minEur = minSat * satUnitEur;
  const feeEur = 0;
  const netEur = Math.max(0, satValEur - feeEur);
  const pct = Math.min(100, (state.satPoints / minSat) * 100);
  const hasMinBalance = state.satPoints >= minSat;
  const validation = validateDestination(method, address);
  const canSubmit = hasMinBalance && validation.valid && !submitting;
  const satCdLeft = Math.max(0, state.boosts.satDropCooldownUntil - nowMs);
  const payoutsLive = Boolean(runtimeConfig?.payoutsLive);
  const zbdLive = Boolean(runtimeConfig?.zbdLive);
  const zbdMsatsPerSat = runtimeConfig?.zbdMsatsPerSat ?? 1;
  const zbdMaxRealSats = runtimeConfig?.zbdMaxRealSats ?? 5_000;
  const zbdPreview = computeZbdMsats(
    Math.max(0, Math.floor(state.satPoints)),
    zbdMsatsPerSat,
    zbdMaxRealSats
  );
  const zbdNeedsSignIn = method === 'ZBD' && zbdLive && !isSignedIn;

  const historyRows = isSignedIn
    ? cloudWithdrawals.map((r) => ({
        id: r.id,
        method: r.method,
        address: r.method === 'ZBD' ? formatZbdDestinationLabel(r.destination) : r.destination,
        amountEur: r.amountEur,
        status: r.status,
        date: r.createdAtMs ? new Date(r.createdAtMs).toLocaleDateString() : 'Cloud',
      }))
    : state.withdrawHistory.map((r) => ({
        id: r.id,
        method: r.method,
        address: r.method === 'ZBD' ? formatZbdDestinationLabel(r.address) : r.address,
        amountEur: r.amountEur,
        status: r.status,
        date: new Date(r.timestamp).toLocaleDateString(),
      }));

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 font-sans"
      role="dialog"
      aria-modal="true"
      aria-label="SAT Reward Wallet"
    >
      <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-xl bg-[#0B1220] border border-[#1E293B] text-[#F1F5F9] shadow-2xl">
        {/* Clean Fintech Top Bar */}
        <div className="px-5 py-4 bg-[#0F172A] border-b border-[#1E293B] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
              <Building2 className="w-4.5 h-4.5 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-semibold tracking-tight text-white truncate">
                {t(lang, 'cashout_title')}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {t(lang, 'cashout_subtitle')}
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close cash out wallet"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Primary Real-Balance Valuation Card */}
          <div className="rounded-xl bg-gradient-to-br from-[#111C31] to-[#0D1627] border border-[#23324D] p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  {t(lang, 'cashout_available')}
                </div>
                <div className="text-3xl sm:text-4xl font-bold tracking-tight text-white tabular-nums mt-0.5">
                  €{satValEur.toFixed(4)}
                </div>
                <div className="text-xs text-emerald-400 tabular-nums mt-0.5">
                  {Math.floor(state.satPoints).toLocaleString()} SAT · Rate: 1 SAT = €{satUnitEur.toFixed(4)}
                </div>
              </div>

              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium flex items-center gap-1 shrink-0 ${
                  payoutsLive
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>
                  {zbdLive
                    ? 'ZBD Instant Live'
                    : payoutsLive
                    ? 'Live Gateway'
                    : 'Manual Review Queue'}
                </span>
              </span>
            </div>

            {/* Minimum Payout Progress */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-300">
                <span className="truncate">{t(lang, 'cashout_min_label')}</span>
                <span className="font-medium tabular-nums shrink-0">
                  €{satValEur.toFixed(2)} / €{minEur.toFixed(2)} ({pct.toFixed(1)}%)
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    hasMinBalance ? 'bg-emerald-500' : 'bg-sky-500'
                  }`}
                  style={{ width: `${Math.max(2, pct)}%` }}
                />
              </div>
            </div>

            {/* Breakdown Row */}
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800/80 text-xs">
              <div>
                <div className="text-slate-400 text-[11px]">Gross</div>
                <div className="font-semibold text-slate-200 tabular-nums">
                  €{satValEur.toFixed(2)}
                </div>
              </div>
              <div>
                <div className="text-slate-400 text-[11px]">Transfer Fee</div>
                <div className="font-semibold text-emerald-400 tabular-nums">€0.00 (0%)</div>
              </div>
              <div>
                <div className="text-slate-400 text-[11px]">Estimated Net</div>
                <div className="font-semibold text-white tabular-nums">
                  €{netEur.toFixed(2)}
                </div>
              </div>
            </div>
          </div>

          {/* Account Verification & Gateway Transparency */}
          <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-3 flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed">
            <AlertCircle className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
            <div>
              {zbdLive ? (
                <span>
                  ZBD (Zebedee) Bitcoin Lightning payouts are active for verified Google accounts. Transfers are capped at {zbdMaxRealSats.toLocaleString()} real BTC sats per request ({zbdMsatsPerSat} msat / in-game SAT).
                </span>
              ) : payoutsLive ? (
                <span>
                  Automated payouts are active. Settled transfers appear with an immutable reference ID in your ledger below.
                </span>
              ) : (
                <span>
                  ZBD Lightning, SEPA, PayPal, and BTC requests are recorded in your ledger as <code className="text-amber-300">pending_review</code>. Instant ZBD payouts activate once <code className="text-sky-300">ZBD_API_KEY</code> is added to server secrets.
                </span>
              )}
            </div>
          </div>

          {!isSignedIn && (
            <button
              type="button"
              onClick={onSignIn}
              className="w-full min-h-10 py-2 px-3 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center justify-center gap-2 text-center leading-tight transition-colors"
            >
              <Cloud className="w-4 h-4 shrink-0" />
              <span>Verify & Link Google Account for Cloud Ledger</span>
            </button>
          )}

          {/* Withdrawal Transfer Form */}
          <div className="rounded-xl bg-[#0F172A] border border-[#1E293B] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                {method === 'ZBD' ? (
                  <Zap className="w-4 h-4 text-amber-400" />
                ) : (
                  <Wallet className="w-4 h-4 text-emerald-400" />
                )}
                <span>{t(lang, 'cashout_method')}</span>
              </span>
              <span className="text-[11px] text-slate-400">
                {method === 'ZBD' ? 'Lightning · Instant' : '1–3 business days'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(['ZBD', 'SEPA EUR', 'PayPal', 'Bitcoin'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setMethod(m);
                    setAddress('');
                  }}
                  className={`h-9 rounded-lg text-xs font-semibold border flex items-center justify-center gap-1 transition-colors ${
                    method === m
                      ? m === 'ZBD'
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                      : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {m === 'ZBD' && <Zap className="w-3.5 h-3.5 shrink-0" />}
                  <span>{m}</span>
                </button>
              ))}
            </div>

            {method === 'ZBD' && (
              <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-amber-200 font-medium flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    ZBD Lightning · {zbdLive ? 'Live API' : 'Pending Review Mode'}
                  </span>
                </span>
                <span className="text-amber-100 tabular-nums">
                  Est. payout: <strong>{zbdPreview.realSats.toLocaleString()}</strong> real sats
                  {zbdPreview.capped ? ' (cap)' : ''}
                </span>
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-[11px] font-medium text-slate-400">
                  {method === 'ZBD'
                    ? 'ZBD Gamertag or Lightning Address'
                    : method === 'Bitcoin'
                    ? 'Destination BTC Address (Mainnet)'
                    : method === 'SEPA EUR'
                    ? 'Recipient IBAN (SEPA Zone)'
                    : 'PayPal Account Email'}
                </label>
                {method === 'ZBD' && validation.zbdKind && (
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-400/30">
                    {validation.zbdKind === 'gamertag' ? 'Gamertag' : 'LN Address'}
                  </span>
                )}
              </div>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder={
                  method === 'ZBD'
                    ? '@alexis or alexis@zbd.gg'
                    : method === 'Bitcoin'
                    ? 'bc1q...'
                    : method === 'SEPA EUR'
                    ? 'FR76 3000 6000 0112 3456 7890 189'
                    : 'payout@example.com'
                }
                autoComplete="off"
                spellCheck={false}
                className="w-full h-10 px-3 rounded-lg bg-[#080D17] border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400 tabular-nums"
              />
              {validation.hint && (
                <div
                  className={`text-[11px] flex items-center gap-1 ${
                    validation.valid ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {validation.valid ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{validation.hint}</span>
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={!canSubmit || zbdNeedsSignIn}
              onClick={() => {
                if (submitting) return;
                void (async () => {
                  setSubmitting(true);
                  try {
                    const ok = await onRequestWithdraw(method, validation.normalized);
                    if (ok !== false) setAddress('');
                  } finally {
                    setSubmitting(false);
                  }
                })();
              }}
              className={`w-full h-10 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${
                canSubmit && !zbdNeedsSignIn
                  ? method === 'ZBD'
                    ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                    : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                  : 'bg-slate-800 text-slate-400 cursor-not-allowed border border-slate-700'
              }`}
            >
              {hasMinBalance && !zbdNeedsSignIn ? (
                method === 'ZBD' ? (
                  <Zap className="w-4 h-4" />
                ) : (
                  <ArrowUpRight className="w-4 h-4" />
                )
              ) : (
                <Lock className="w-3.5 h-3.5" />
              )}
              <span>
                {submitting
                  ? 'Sending payout...'
                  : zbdNeedsSignIn
                  ? 'Sign in with Google for live ZBD payout'
                  : !hasMinBalance
                  ? t(lang, 'cashout_locked')
                  : !validation.valid
                  ? method === 'ZBD'
                    ? 'Enter valid ZBD Gamertag or LN Address'
                    : `Enter valid ${method} destination`
                  : method === 'ZBD' && zbdLive
                  ? `Send via ZBD (€${netEur.toFixed(2)})`
                  : `${t(lang, 'cashout_submit')} (€${netEur.toFixed(2)})`}
              </span>
            </button>
          </div>

          {/* Payout Ledger Table */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
              <span>{t(lang, 'cashout_history')}</span>
              <span className="text-[11px] font-normal text-slate-400">
                {historyRows.length} record{historyRows.length === 1 ? '' : 's'}
              </span>
            </div>

            {historyRows.length === 0 ? (
              <div className="rounded-lg bg-[#0F172A] border border-[#1E293B] p-3 text-xs text-slate-400 text-center">
                No payout requests submitted yet. Complete the 5-step SAT quests to reach €5.00.
              </div>
            ) : (
              <div className="rounded-lg border border-[#1E293B] overflow-hidden divide-y divide-[#1E293B] bg-[#0F172A]">
                {historyRows.slice(0, 6).map((req) => (
                  <div
                    key={req.id}
                    className="px-3 py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-slate-200 truncate">
                        {req.method} · <span className="text-slate-400">{req.date}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 truncate tabular-nums">
                        {req.address}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-semibold text-white tabular-nums">
                        €{req.amountEur.toFixed(2)}
                      </div>
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-medium ${
                          req.status === 'paid'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : req.status === 'rejected'
                            ? 'bg-rose-500/15 text-rose-300'
                            : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {req.status.replace('_', ' ')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Subtle Secondary Action to Top Up Balance via Ad */}
          <div className="pt-1 border-t border-slate-800/80 flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400">Need more SAT toward €5.00?</span>
            <button
              type="button"
              disabled={satCdLeft > 0}
              onClick={onWatchSatAd}
              className={`px-3 h-8 rounded-lg text-[11px] font-medium flex items-center gap-1.5 transition-colors ${
                satCdLeft > 0
                  ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  : 'bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-700'
              }`}
            >
              <PlaySquare className="w-3.5 h-3.5" />
              <span>
                {satCdLeft > 0
                  ? `Cooldown (${formatDuration(Math.ceil(satCdLeft / 1000))})`
                  : 'Ad Bonus (+25 SAT)'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ---------------- APK UPDATE MODAL ---------------- */
export const UpdateAvailableModal: React.FC<{
  info: ApkUpdateInfo;
  isBackingUp?: boolean;
  onDownload: () => void;
  onClose: () => void;
}> = ({ info, isBackingUp = false, onDownload, onClose }) => {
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
            <h2 className="font-display text-sm text-[#FFE29A]">MISE À JOUR PRÊTE</h2>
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
          Une nouvelle version de Crypto Empire (v{info.remoteVersion}) est disponible. Ta partie et tes SAT sont sauvegardés avant le téléchargement.
        </p>

        <div className="px-3 py-2 bg-[#1A130C] border border-[#8A6424] flex items-center justify-between text-[10px] font-pixel text-[#FFE29A]">
          <span>Installée : v{info.currentVersion}</span>
          <span className="text-[#8BF03B]">Nouvelle : v{info.remoteVersion}</span>
        </div>

        {info.notes && (
          <div className="px-2.5 py-1.5 bg-[#181411] border border-[#3E352D] text-[10px] text-[#E5DAC8] leading-snug">
            {info.notes}
          </div>
        )}

        <div className="px-2.5 py-1.5 bg-[#112416] border border-[#34D399]/50 text-[10px] text-[#86EFAC] flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>Sauvegarde locale + Firebase Cloud sécurisée avant installation.</span>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            disabled={isBackingUp}
            onClick={onClose}
            className="game-btn btn-cream flex-1 h-9 text-[10px] font-pixel font-bold"
          >
            PLUS TARD
          </button>
          <button
            type="button"
            disabled={isBackingUp}
            onClick={onDownload}
            className="game-btn btn-lime flex-1 h-9 text-[10px] font-pixel font-bold flex items-center justify-center gap-1 disabled:opacity-75"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isBackingUp ? 'SAUVEGARDE...' : 'METTRE À JOUR'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

/* ---------------- CHANGELOG MODAL ---------------- */
export const ChangelogModal: React.FC<{
  language?: SupportedLanguage;
  appVersion: string;
  onClose: () => void;
}> = ({ language = 'auto', appVersion, onClose }) => {
  const entries = getLocalizedChangelog(language);
  const tagStyles: Record<'NEW' | 'AUDIO' | 'FIX' | 'CLOUD', string> = {
    AUDIO: 'bg-[#38BDF8]/20 text-[#7DD3FC] border-[#38BDF8]/50',
    CLOUD: 'bg-[#34D399]/20 text-[#86EFAC] border-[#34D399]/50',
    NEW: 'bg-[#F5A623]/20 text-[#FFE29A] border-[#F5A623]/50',
    FIX: 'bg-[#A78BFA]/20 text-[#DDD6FE] border-[#A78BFA]/50',
  };

  return (
    <div
      className="fixed inset-0 z-[55] bg-black/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Changelog"
    >
      <div className="w-full max-w-md max-h-[85dvh] overflow-y-auto pixel-panel-gold p-4 sm:p-5 space-y-3 shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <ScrollText className="w-5 h-5 text-[#F5A623] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display font-bold text-base sm:text-lg text-[#FFE29A] truncate">
                {t(language, 'changelog_title')}
              </h2>
              <div className="text-[10px] font-pixel text-[#B8AC99]">
                Crypto Empire · v{appVersion}
              </div>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close changelog"
            onClick={onClose}
            className="w-8 h-8 rounded bg-[#302822] hover:bg-[#3E342C] flex items-center justify-center text-[#D8CEC0] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          {entries.map((entry) => (
            <div
              key={entry.version}
              className="p-3 bg-[#181411] border border-[#4A4035] space-y-2"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="font-pixel text-[11px] font-bold text-[#FFE29A]">
                    v{entry.version}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 border text-[9px] font-pixel font-bold ${tagStyles[entry.tag]}`}
                  >
                    {entry.tag}
                  </span>
                </div>
                <span className="text-[10px] font-mono-num text-[#9E9283]">{entry.date}</span>
              </div>
              <div className="text-xs font-semibold text-[#FFF9E6]">{entry.title}</div>
              <ul className="space-y-1 text-[11px] text-[#D5C9B8] leading-snug list-disc pl-4">
                {entry.items.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="game-btn btn-gold w-full h-9 text-[10px] font-pixel font-bold"
        >
          OK
        </button>
      </div>
    </div>
  );
};

