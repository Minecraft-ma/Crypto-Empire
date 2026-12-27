import React from 'react';
import { ArrowRightLeft, TrendingDown, TrendingUp } from 'lucide-react';
import { CRYPTO_CURRENCIES, FLOORS } from '../game/data';
import {
  getCryptoProductionPerSec,
  getFloorProductionPerSec,
  getResolvedBuyQuantity,
  getTotalProductionPerSec,
  getUnlockedFloorCount,
} from '../game/engine';
import { formatCrypto, formatNumber, formatRate } from '../game/format';
import type { GameState } from '../game/types';
import { CoinIcon, CryptoBadgeGlyph } from './CryptoIcons';

interface UpgradesExchangeViewProps {
  state: GameState;
  nowMs: number;
  onUpgradeFloor: (floorId: number) => void;
  onExchangeCrypto: (symbol: string) => void;
}

export const UpgradesExchangeView: React.FC<UpgradesExchangeViewProps> = ({
  state,
  nowMs,
  onUpgradeFloor,
  onExchangeCrypto,
}) => {
  const unlockedCount = getUnlockedFloorCount(state);
  const unlockedFloors = FLOORS.filter((f) => state.floors[f.id]?.unlocked);
  const empireScale = Math.max(1, Math.sqrt(getTotalProductionPerSec(state, nowMs) + 1) * 0.45);

  return (
    <div className="w-full h-full overflow-y-auto mine-scroll p-3 sm:p-5 pixel-stone-bg">
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Left: Quick Floor Machine Upgrades */}
        <section>
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h2 className="font-display font-bold text-base sm:text-xl tracking-wide text-[#F5F0E6]">
              Upgrades
            </h2>
            <span className="text-[11px] sm:text-xs text-[#E2D7C3]">
              Buy: {state.settings.buyAmount === 'max' ? 'MAX' : `x${state.settings.buyAmount}`}
            </span>
          </div>

          <div className="divide-y-2 divide-[#0C0907] pixel-panel overflow-hidden">
            {unlockedFloors.map((floor) => {
              const fState = state.floors[floor.id];
              const buy = getResolvedBuyQuantity(state, floor.id);
              const prod = getFloorProductionPerSec(state, floor.id, nowMs);
              const nextMilestone = Math.ceil((fState.level + 0.1) / 15) * 15;

              return (
                <div
                  key={floor.id}
                  className="px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-pixel font-bold text-[#F4EBD9] truncate">
                        F{floor.id} · {floor.machineName}
                      </span>
                      <span className="font-mono-num text-base text-[#F7C348]">Lv.{fState.level}</span>
                    </div>
                    <div className="text-[10px] font-pixel text-[#9E9283]">
                      {formatRate(prod)} · 1.35x AT Lv.{nextMilestone}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!buy.canAfford}
                    onClick={() => onUpgradeFloor(floor.id)}
                    className={`game-btn px-3.5 h-9 text-[11px] font-pixel font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                      buy.canAfford
                        ? 'btn-lime'
                        : 'bg-[#5A4E43] text-[#DDD3C5]'
                    }`}
                  >
                    <span>+{buy.quantity}</span>
                    <span aria-hidden="true">·</span>
                    <CoinIcon className="w-3.5 h-3.5" />
                    <span className="font-mono-num text-base leading-none">{formatNumber(buy.cost)}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right: Simulated Cryptocurrency Exchange */}
        <section>
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h2 className="font-display text-sm sm:text-base text-[#F4EBD9]">
              CRYPTO EXCHANGE
            </h2>
            <span className="text-[10px] font-pixel text-[#9E9283]">IN-GAME MARKET</span>
          </div>

          <div className="divide-y-2 divide-[#0C0907] pixel-panel overflow-hidden">
            {CRYPTO_CURRENCIES.map((c) => {
              const unlocked = unlockedCount >= c.unlockFloor;
              const bal = state.cryptoBalances[c.id] || 0;
              const rate = state.market.rates[c.id] ?? c.baseRate;
              const prev = state.market.previousRates[c.id] ?? rate;
              const deltaPct = prev > 0 ? ((rate - prev) / prev) * 100 : 0;
              const isUp = deltaPct >= 0;
              const mineRate = getCryptoProductionPerSec(state, c.id, nowMs);
              const payout = Math.floor(bal * rate * empireScale);

              return (
                <div
                  key={c.id}
                  className={`px-4 py-3 flex items-center justify-between gap-3 ${
                    unlocked ? '' : 'opacity-55'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <CryptoBadgeGlyph symbol={c.symbol} color={c.accentColor} size={32} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm font-semibold text-[#F5F0E6]">
                        <span className="truncate">{c.name}</span>
                        {c.isFictional && (
                          <span className="text-[10px] font-normal text-[#A89E90]">Original</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-[#9E9283]">
                        {unlocked ? (
                          <>
                            <span className="font-mono-num text-[#E8DFD1]">
                              {formatCrypto(bal)} {c.symbol}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num">
                              +{mineRate.toFixed(4)}/s
                            </span>
                          </>
                        ) : (
                          <span>Unlocks at Floor {c.unlockFloor}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {unlocked && (
                      <div className="text-right leading-tight hidden sm:block">
                        <div className="font-mono-num text-xs font-semibold text-[#F5F0E6]">
                          {rate.toFixed(1)}x
                        </div>
                        <div
                          className={`flex items-center justify-end gap-0.5 text-[11px] font-mono-num ${
                            isUp ? 'text-[#34D399]' : 'text-[#F87171]'
                          }`}
                        >
                          {isUp ? (
                            <TrendingUp className="w-3 h-3" />
                          ) : (
                            <TrendingDown className="w-3 h-3" />
                          )}
                          <span>
                            {isUp ? '+' : ''}
                            {deltaPct.toFixed(1)}%
                          </span>
                        </div>
                      </div>
                    )}

                    <button
                      type="button"
                      data-testid={`exchange-${c.id}`}
                      disabled={!unlocked || payout <= 0}
                      onClick={() => onExchangeCrypto(c.id)}
                      className={`game-btn px-3 h-9 rounded text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
                        unlocked && payout > 0
                          ? 'bg-[#34D399] hover:bg-[#4ADE80] text-[#062C1E]'
                          : 'bg-[#332C26] text-[#9E9283] border border-[#443B32]'
                      }`}
                    >
                      <ArrowRightLeft className="w-3.5 h-3.5" />
                      <span className="font-mono-num">
                        {payout > 0 ? `+${formatNumber(payout)}` : 'Convert'}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <p className="mt-2.5 text-xs text-[#9E9283] leading-relaxed">
            In-game exchange rates update every 12 seconds for gameplay conversion to Coins.
          </p>
        </section>
      </div>
    </div>
  );
};
