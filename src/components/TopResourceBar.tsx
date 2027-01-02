import React from 'react';
import { BarChart3, Settings, Volume2, VolumeX, Zap } from 'lucide-react';
import { getActiveBoostMultiplier, getTotalProductionPerSec, xpNeededForLevel } from '../game/engine';
import { formatClock, formatNumber, formatRate } from '../game/format';
import { t } from '../game/i18n';
import type { GameState } from '../game/types';
import { CoinIcon, GemIcon, HubIcon, SatCoinIcon } from './CryptoIcons';

interface TopResourceBarProps {
  state: GameState;
  nowMs: number;
  onOpenSettings: () => void;
  onOpenStats: () => void;
  onToggleMute: () => void;
  onOpenShop: () => void;
  onOpenCashOut: () => void;
}

export const TopResourceBar: React.FC<TopResourceBarProps> = ({
  state,
  nowMs,
  onOpenSettings,
  onOpenStats,
  onToggleMute,
  onOpenShop,
  onOpenCashOut,
}) => {
  const cps = getTotalProductionPerSec(state, nowMs);
  const boostMult = getActiveBoostMultiplier(state, nowMs);
  const xpReq = xpNeededForLevel(state.level);
  const xpPct = Math.min(100, Math.round((state.xp / Math.max(1, xpReq)) * 100));

  const doubleLeft = Math.max(0, state.boosts.doubleProductionUntil - nowMs);
  const overdriveLeft = Math.max(0, state.boosts.overdriveUntil - nowMs);
  const activeBoostLeft = Math.max(doubleLeft, overdriveLeft);

  const lang = state.settings.language;

  return (
    <header
      className="shrink-0 w-full min-h-[54px] sm:min-h-[64px] pt-[max(4px,env(safe-area-inset-top))] pb-1 px-1.5 sm:px-4 pixel-topbar flex items-center justify-between gap-1 sm:gap-2 z-20"
      aria-label="Resource bar"
    >
      {/* Left: 4 Crisp Gold-Beveled Resource Plaques (icon+value on mobile, label+value on desktop) */}
      <div className="flex items-center gap-1 sm:gap-2.5 min-w-0 flex-1 overflow-hidden">
        {/* Coins */}
        <div
          className="pixel-plaque px-1.5 sm:px-3 py-1 sm:py-1 flex items-center gap-1 sm:gap-2 shrink min-w-0 sm:shrink-0 sm:min-w-[116px]"
          title="Coins Balance"
        >
          <CoinIcon className="w-4 h-4 sm:w-6 sm:h-6 shrink-0" />
          <div className="leading-none min-w-0">
            <div className="hidden sm:block text-[8px] font-pixel text-[#F7D774] tracking-wider">{t(lang, 'coins')}</div>
            <div
              data-testid="hud-coins"
              className="font-mono-num text-[14px] sm:text-2xl leading-none font-bold text-[#FFF9E6] whitespace-nowrap"
            >
              {formatNumber(state.coins, state.settings.compactNumbers)}
            </div>
          </div>
        </div>

        {/* Gems */}
        <div
          className="pixel-plaque flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-1 shrink min-w-0 sm:shrink-0"
          title="Premium Gems"
        >
          <GemIcon className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
          <div className="leading-none min-w-0">
            <div className="hidden sm:block text-[8px] font-pixel text-[#7DD3FC] tracking-wider">{t(lang, 'gems')}</div>
            <div data-testid="hud-gems" className="font-mono-num text-[14px] sm:text-xl leading-none font-bold text-[#FFF9E6] whitespace-nowrap">
              {formatNumber(state.gems)}
            </div>
          </div>
        </div>

        {/* SAT Reward Currency (Clickable Cash Out Wallet) */}
        <div className="relative flex flex-col items-center shrink min-w-0 sm:shrink-0">
          <button
            type="button"
            data-testid="hud-sat-button"
            data-tutorial="cash-out"
            onClick={onOpenCashOut}
            className="pixel-plaque-cash px-1.5 sm:px-3 py-1 flex items-center gap-1 sm:gap-1.5 hover:brightness-110 transition-all text-left"
            title="SAT Reward Balance (€0.0001 each · Cash Out at €5.00)"
          >
            <SatCoinIcon className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            <div className="leading-none min-w-0">
              <div className="hidden sm:block text-[8px] font-pixel text-[#A3FF52] tracking-wider">
                {t(lang, 'sat_cash')}
              </div>
              <div data-testid="hud-sat" className="font-mono-num text-[14px] sm:text-xl leading-none font-bold text-[#FFF9E6] whitespace-nowrap">
                {formatNumber(state.satPoints)}
              </div>
            </div>
          </button>
          <span className="pointer-events-none hidden sm:block text-[7px] font-pixel font-bold text-[#A3FF52] leading-none mt-0.5 tracking-wide drop-shadow-[1px_1px_0_#0A1404]">
            CASH OUT!
          </span>
        </div>

        {/* Production Rate (hidden on ultra-narrow <375px? No, fits comfortably without label!) */}
        <div
          className="pixel-plaque px-1.5 sm:px-3 py-1 flex items-center gap-1 shrink min-w-0 sm:shrink-0"
          title="Production per second"
        >
          <Zap className="w-3 h-3 text-[#8BF03B] shrink-0 sm:hidden" />
          <div className="leading-none min-w-0">
            <div className="hidden sm:block text-[8px] font-pixel text-[#8BF03B] tracking-wider">{t(lang, 'rate')}</div>
            <div
              data-testid="hud-cps"
              className="font-mono-num text-[13px] sm:text-xl leading-none font-bold text-[#B8FF7A] whitespace-nowrap"
            >
              {formatRate(cps)}
            </div>
          </div>
        </div>

        {/* HUB virtual reward points (desktop) */}
        <div
          className="pixel-plaque hidden lg:flex items-center gap-1.5 px-2.5 py-1 shrink-0"
          title="Virtual HUB Reward Points (Non-Redeemable)"
        >
          <HubIcon className="w-5 h-5 shrink-0" />
          <div className="leading-none">
            <div className="text-[8px] font-pixel text-[#6EE7B7] tracking-wider">HUB</div>
            <div data-testid="hud-hub" className="font-mono-num text-xl leading-none font-bold text-[#FFF9E6]">
              {formatNumber(state.hubPoints)}
            </div>
          </div>
        </div>

        {/* Level & XP (wide desktop) */}
        <div className="pixel-plaque hidden xl:flex flex-col justify-center shrink-0 px-2.5 py-1 w-28">
          <div className="flex items-center justify-between text-[9px] font-pixel text-[#FFE29A]">
            <span>Lv.{state.level}</span>
            <span className="font-mono-num text-sm text-[#FFF9E6] leading-none">{xpPct}%</span>
          </div>
          <div className="h-2 mt-0.5 w-full bg-[#130D07] border border-[#6E5120] overflow-hidden">
            <div className="h-full bg-[#8BF03B]" style={{ width: `${xpPct}%` }} />
          </div>
        </div>
      </div>

      {/* Right: Active Boost & Utility Buttons */}
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        {boostMult > 1 ? (
          <button
            type="button"
            onClick={onOpenShop}
            className="game-btn btn-gold hidden sm:flex items-center gap-1.5 px-2.5 h-10 text-[10px] font-pixel font-bold whitespace-nowrap shrink-0"
            title="Active production boost — click to extend"
          >
            <Zap className="w-3.5 h-3.5 shrink-0" />
            <span className="font-mono-num text-base">{boostMult}x · {formatClock(activeBoostLeft)}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenShop}
            className="game-btn btn-lime hidden sm:flex items-center gap-1 px-3 h-10 text-[10px] font-pixel font-bold whitespace-nowrap shrink-0"
            title="Activate free AdMob boost"
          >
            <Zap className="w-3.5 h-3.5 shrink-0" />
            <span>2X BOOST</span>
          </button>
        )}

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          aria-label={state.settings.muted ? 'Unmute audio' : 'Mute audio'}
          className="game-btn btn-cream w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center shrink-0"
        >
          {state.settings.muted ? <VolumeX className="w-4 h-4 text-[#C2271D]" /> : <Volume2 className="w-4 h-4" />}
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenStats();
          }}
          aria-label="Statistics"
          className="game-btn btn-cream flex w-8 h-8 sm:w-10 sm:h-10 items-center justify-center shrink-0"
        >
          <BarChart3 className="w-4 h-4" />
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenSettings();
          }}
          aria-label="Settings"
          className="game-btn btn-cream w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center shrink-0"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
