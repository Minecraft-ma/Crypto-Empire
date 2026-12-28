import React from 'react';
import { ArrowRightLeft, Sparkles, TrendingDown, TrendingUp } from 'lucide-react';
import { CRYPTO_CURRENCIES, FLOORS } from '../game/data';
import {
  getCryptoExchangePreview,
  getCryptoProductionPerSec,
  getFloorProductionPerSec,
  getResolvedBuyQuantity,
  getUnlockedFloorCount,
} from '../game/engine';
import { formatCrypto, formatNumber, formatRate } from '../game/format';
import { t } from '../game/i18n';
import type { GameState } from '../game/types';
import { CoinIcon, CryptoBadgeGlyph } from './CryptoIcons';

interface UpgradesExchangeViewProps {
  state: GameState;
  nowMs: number;
  onUpgradeFloor: (floorId: number) => void;
  onExchangeCrypto: (symbol: string) => void;
  onExchangeAllCrypto: () => void;
}

export const UpgradesExchangeView: React.FC<UpgradesExchangeViewProps> = ({
  state,
  nowMs,
  onUpgradeFloor,
  onExchangeCrypto,
  onExchangeAllCrypto,
}) => {
  const lang = state.settings.language;
  const unlockedCount = getUnlockedFloorCount(state);
  const unlockedFloors = FLOORS.filter((f) => state.floors[f.id]?.unlocked);

  const cryptoPreviews = CRYPTO_CURRENCIES.map((c) => {
    const unlocked = unlockedCount >= c.unlockFloor;
    const preview = getCryptoExchangePreview(state, c.id, nowMs);
    return { def: c, unlocked, ...preview };
  });
  const totalSellableCoins = cryptoPreviews.reduce(
    (sum, item) => sum + (item.unlocked && item.canSell ? item.payout : 0),
    0
  );

  return (
    <div className="w-full h-full overflow-y-auto mine-scroll p-3 sm:p-5 pixel-stone-bg">
      <div className="max-w-6xl mx-auto space-y-4 pb-4">
        {/* Crystal-clear Top Purpose Banner with 1-Tap Sell All */}
        <div className="pixel-panel-gold p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <ArrowRightLeft className="w-5 h-5 text-[#FFE066] shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display font-bold text-sm sm:text-lg text-[#FFF9E6]">
                {t(lang, 'nav_trade')} · Crypto → Coins
              </h2>
              <p className="text-xs text-[#FFE29A] mt-0.5 leading-snug">
                {t(lang, 'trade_explain')}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={totalSellableCoins <= 0}
            onClick={onExchangeAllCrypto}
            className={`game-btn h-10 px-4 text-xs font-pixel font-bold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 ${
              totalSellableCoins > 0 ? 'btn-lime' : 'bg-[#4D4238] text-[#BFB3A2]'
            }`}
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>
              {totalSellableCoins > 0
                ? `${t(lang, 'trade_all_btn')} (+${formatNumber(totalSellableCoins)})`
                : t(lang, 'trade_all_btn')}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Primary Focus First: Live Crypto Exchange with BEFORE -> AFTER Payout */}
          <section className="order-1">
            <div className="mb-2.5 flex items-baseline justify-between gap-2">
              <h3 className="font-display text-sm sm:text-base text-[#F4EBD9]">
                CRYPTO → COINS
              </h3>
              <span className="text-[10px] font-pixel text-[#8BF03B]">
                {totalSellableCoins > 0
                  ? `${t(lang, 'ready_badge')}: +${formatNumber(totalSellableCoins)}`
                  : 'MINING LIVE...'}
              </span>
            </div>

            <div className="divide-y-2 divide-[#0C0907] pixel-panel overflow-hidden">
              {cryptoPreviews.map(({ def: c, unlocked, balance, rate, payout, canSell }) => {
                const prev = state.market.previousRates[c.id] ?? rate;
                const deltaPct = prev > 0 ? ((rate - prev) / prev) * 100 : 0;
                const isUp = deltaPct >= 0;
                const mineRate = getCryptoProductionPerSec(state, c.id, nowMs);

                return (
                  <div
                    key={c.id}
                    className={`px-3.5 sm:px-4 py-3 flex items-center justify-between gap-3 ${
                      unlocked ? (canSell ? 'bg-[#173022]/45' : '') : 'opacity-50'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <CryptoBadgeGlyph symbol={c.symbol} color={c.accentColor} size={34} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-[#F5F0E6]">
                          <span className="truncate">{c.name}</span>
                          {unlocked && canSell && (
                            <span className="px-1.5 py-0.5 bg-[#1B4B2A] border border-[#34D399] text-[8px] font-pixel text-[#A7F3D0]">
                              {t(lang, 'ready_badge')}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#C7BCAA]">
                          {unlocked ? (
                            <>
                              <span className="font-mono-num text-[#FFF9E6]">
                                {formatCrypto(balance)} {c.symbol}
                              </span>
                              <span className="font-mono-num text-[#8BF03B]">
                                (+{mineRate.toFixed(4)}/s)
                              </span>
                              <span
                                className={`inline-flex items-center gap-0.5 text-[11px] font-mono-num ${
                                  isUp ? 'text-[#34D399]' : 'text-[#F87171]'
                                }`}
                              >
                                {isUp ? (
                                  <TrendingUp className="w-3 h-3" />
                                ) : (
                                  <TrendingDown className="w-3 h-3" />
                                )}
                                {rate.toFixed(0)}x ({isUp ? '+' : ''}
                                {deltaPct.toFixed(1)}%)
                              </span>
                            </>
                          ) : (
                            <span>Unlocks at Floor {c.unlockFloor}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      data-testid={`exchange-${c.id}`}
                      disabled={!unlocked || !canSell}
                      onClick={() => onExchangeCrypto(c.id)}
                      className={`game-btn px-3 h-10 rounded text-xs font-pixel font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                        unlocked && canSell
                          ? 'btn-lime'
                          : 'bg-[#332C26] text-[#9E9283] border border-[#443B32]'
                      }`}
                    >
                      <CoinIcon className="w-3.5 h-3.5 shrink-0" />
                      <span className="font-mono-num text-base leading-none">
                        {canSell ? `+${formatNumber(payout)}` : '0'}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Secondary: Quick Machine Upgrades with Visible BEFORE -> AFTER CPS Gain */}
          <section className="order-2">
            <div className="mb-2.5 flex items-baseline justify-between gap-2">
              <h3 className="font-display text-sm sm:text-base text-[#F4EBD9]">
                BAY UPGRADES (BEFORE → AFTER)
              </h3>
              <span className="text-[10px] font-pixel text-[#E2D7C3]">
                Buy: {state.settings.buyAmount === 'max' ? 'MAX' : `x${state.settings.buyAmount}`}
              </span>
            </div>

            <div className="divide-y-2 divide-[#0C0907] pixel-panel overflow-hidden">
              {unlockedFloors.map((floor) => {
                const fState = state.floors[floor.id];
                const buy = getResolvedBuyQuantity(state, floor.id);
                const prodNow = getFloorProductionPerSec(state, floor.id, nowMs);
                const previewState = {
                  ...state,
                  floors: {
                    ...state.floors,
                    [floor.id]: { ...fState, level: fState.level + buy.quantity },
                  },
                };
                const prodAfter = getFloorProductionPerSec(previewState, floor.id, nowMs);
                const deltaCps = Math.max(0, prodAfter - prodNow);

                return (
                  <div
                    key={floor.id}
                    className="px-3.5 sm:px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-pixel font-bold text-[#F4EBD9] truncate">
                          F{floor.id} · {floor.machineName}
                        </span>
                        <span className="font-mono-num text-sm text-[#F7C348]">
                          Lv.{fState.level}→{fState.level + buy.quantity}
                        </span>
                      </div>
                      <div className="text-xs font-mono-num text-[#8BF03B] mt-0.5">
                        {formatRate(prodNow)} → {formatRate(prodAfter)}{' '}
                        <span className="text-[#FFE29A]">(+{formatRate(deltaCps)})</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!buy.canAfford}
                      onClick={() => onUpgradeFloor(floor.id)}
                      className={`game-btn px-3.5 h-10 text-[11px] font-pixel font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                        buy.canAfford
                          ? 'btn-lime'
                          : 'bg-[#5A4E43] text-[#DDD3C5]'
                      }`}
                    >
                      <span>+{buy.quantity}</span>
                      <CoinIcon className="w-3.5 h-3.5" />
                      <span className="font-mono-num text-base leading-none">
                        {formatNumber(buy.cost)}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
