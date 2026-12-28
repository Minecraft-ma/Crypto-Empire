import React, { useState } from 'react';
import {
  ArrowUp,
  BarChart3,
  Globe,
  Lock,
  PlaySquare,
  ShoppingCart,
  Trophy,
  User,
  Wallet,
  Zap,
} from 'lucide-react';
import { FLOORS, PIXEL_ART_ASSETS, WORKERS } from '../game/data';
import {
  getActiveBoostMultiplier,
  getActiveQuest,
  getFloorProductionPerSec,
  getResolvedBuyQuantity,
  getTapPower,
} from '../game/engine';
import { formatClock, formatNumber, formatRate } from '../game/format';
import { t } from '../game/i18n';
import { WORKER_PIXEL_SPRITES } from '../game/pixelSprites';
import type { GameState } from '../game/types';
import { CoinIcon, SatCoinIcon } from './CryptoIcons';
import { MiningFloorCanvas } from './MiningFloorCanvas';
import { PixelSprite } from './PixelSprite';

interface MineViewProps {
  state: GameState;
  nowMs: number;
  pulseCounters: Record<number, number>;
  onTapFloor: (floorId: number, clientX: number, clientY: number) => void;
  onUpgradeFloor: (floorId: number) => void;
  onUnlockFloor: (floorId: number) => void;
  onChangeBuyAmount: (amount: 1 | 10 | 100 | 'max') => void;
  onOpenWorkers: () => void;
  onOpenStats: () => void;
  onOpenMissions: () => void;
  onOpenShop: () => void;
  onOpenCashOut: () => void;
  onOpenLeaderboard: () => void;
  onClaimQuest: (doubledByAd: boolean) => void;
  onWatchRewardedAd: (placement: 'double_production' | 'overdrive') => void;
}

interface FloatingPop {
  id: number;
  x: number;
  y: number;
  text: string;
}

export const MineView: React.FC<MineViewProps> = ({
  state,
  nowMs,
  pulseCounters,
  onTapFloor,
  onUpgradeFloor,
  onUnlockFloor,
  onChangeBuyAmount,
  onOpenWorkers,
  onOpenStats,
  onOpenMissions,
  onOpenShop,
  onOpenCashOut,
  onOpenLeaderboard,
  onClaimQuest,
  onWatchRewardedAd,
}) => {
  const [pops, setPops] = useState<FloatingPop[]>([]);
  const [popId, setPopId] = useState(1);
  const [skyError, setSkyError] = useState(false);

  const lang = state.settings.language;
  const boostMult = getActiveBoostMultiplier(state, nowMs);
  const tapPower = getTapPower(state, nowMs);
  const doubleLeft = Math.max(0, state.boosts.doubleProductionUntil - nowMs);
  const overdriveLeft = Math.max(0, state.boosts.overdriveUntil - nowMs);
  const quest = getActiveQuest(state);
  const questDone = quest.progress >= quest.target;
  const questPct = Math.min(100, Math.round((quest.progress / Math.max(1, quest.target)) * 100));

  const handleFloorCanvasTap = (floorId: number, clientX: number, clientY: number) => {
    onTapFloor(floorId, clientX, clientY);
    const id = popId;
    setPopId((n) => n + 1);
    setPops((prev) => [
      ...prev.slice(-7),
      { id, x: clientX, y: clientY, text: `+${formatNumber(tapPower)}` },
    ]);
    window.setTimeout(() => {
      setPops((prev) => prev.filter((p) => p.id !== id));
    }, 700);
  };

  const highestUnlocked = FLOORS.reduce(
    (max, f) => (state.floors[f.id]?.unlocked ? Math.max(max, f.id) : max),
    1
  );
  const visibleFloors = FLOORS.filter((f) => f.id <= Math.min(FLOORS.length, highestUnlocked + 4));

  return (
    <div className="relative w-full h-full flex flex-col overflow-hidden bg-[#5C3D24]">
      {/* Scrollable World: Sunny Meadow Surface + Stacked Textured Underground Mining Floors */}
      <div className="flex-1 overflow-y-auto mine-scroll bg-[#6B4728]">
        {/* Sunlit 16-bit Pixel Meadow Surface Banner right above Floor 1 */}
        <div className="relative w-full min-h-[148px] sm:min-h-[168px] overflow-hidden border-b-4 border-[#3D2512] flex flex-col justify-between gap-2 p-2 sm:p-3">
          {!skyError ? (
            <img
              src={PIXEL_ART_ASSETS.surfaceSky}
              alt="Bright sunny pixel-art surface above the Crypto Empire mine"
              referrerPolicy="no-referrer"
              onError={() => setSkyError(true)}
              className="pixelated absolute inset-0 w-full h-full object-cover object-[center_45%]"
            />
          ) : (
            <div
              className="absolute inset-0"
              style={{
                background: 'linear-gradient(180deg, #4CC3FF 0%, #8AE856 72%, #754E2A 100%)',
              }}
            />
          )}

          {/* Subtle scrim for crisp HUD contrast */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/22 via-transparent to-black/28" />

          {/* Organized Top HUD Cluster (Left quick buttons · Center Mission #N card · Right quick buttons) */}
          <div className="relative z-10 flex items-start justify-between gap-1.5 sm:gap-3">
            {/* Left square cream buttons */}
            <div className="flex flex-col gap-1.5 shrink-0">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={onOpenStats}
                  title="Statistics"
                  aria-label="Open statistics"
                  className="game-btn btn-cream w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center"
                >
                  <BarChart3 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onOpenWorkers}
                  title="Crew & Workers"
                  aria-label="Open workers"
                  className="game-btn btn-cream w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center"
                >
                  <User className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onOpenLeaderboard}
                  title="Global Leaderboard"
                  aria-label="Open leaderboard"
                  className="game-btn btn-cream hidden sm:flex w-9 h-9 items-center justify-center"
                >
                  <Globe className="w-4 h-4 text-[#0369A1]" />
                </button>
              </div>
              <div className="pixel-plaque px-2 py-1 text-[9px] sm:text-[10px] font-pixel text-[#B8FF7A] text-center whitespace-nowrap">
                {highestUnlocked}/{FLOORS.length} <span className="hidden sm:inline">BAYS</span>
              </div>
            </div>

            {/* Center Gold-Beveled Endless Mission #N Quest Card (exact screenshot motif!) */}
            <div
              data-testid="hud-quest-card"
              data-tutorial="quest-card"
              className={`flex-1 max-w-md pixel-plaque px-2.5 sm:px-3.5 py-1.5 sm:py-2 flex flex-col items-center gap-1 text-center min-w-0 transition-shadow ${
                questDone ? 'ring-2 ring-[#A3FF52] shadow-[0_0_16px_rgba(163,255,82,0.55)]' : ''
              }`}
            >
              <div className="flex items-center justify-center gap-1.5 sm:gap-2 flex-wrap leading-none">
                <span className="text-[10px] sm:text-xs font-pixel font-bold text-[#FFF9E6]">
                  {quest.title}
                </span>
                <span className="text-[9px] sm:text-[11px] font-pixel font-bold text-[#FFE29A]">
                  {quest.detail}
                </span>
                <span className="inline-flex items-center gap-0.5 text-[10px] sm:text-xs font-mono-num font-bold text-[#FB923C]">
                  <SatCoinIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  +{quest.rewardSat}
                </span>
              </div>

              {questDone ? (
                <div className="w-full flex items-center justify-center gap-1.5 pt-0.5">
                  <button
                    type="button"
                    data-testid="claim-quest-button"
                    onClick={() => onClaimQuest(false)}
                    className="game-btn btn-lime flex-1 max-w-[140px] h-7 sm:h-8 px-2 text-[9px] sm:text-[10px] font-pixel font-bold whitespace-nowrap"
                  >
                    {t(lang, 'quest_claim')} +{quest.rewardSat} SAT
                  </button>
                  <button
                    type="button"
                    data-testid="claim-quest-double-button"
                    onClick={() => onClaimQuest(true)}
                    className="game-btn btn-sky flex-1 max-w-[130px] h-7 sm:h-8 px-2 text-[9px] sm:text-[10px] font-pixel font-bold flex items-center justify-center gap-1 whitespace-nowrap"
                  >
                    <PlaySquare className="w-3 h-3 shrink-0" />
                    <span>{t(lang, 'quest_double_ad')} (+{quest.rewardSat * 2})</span>
                  </button>
                </div>
              ) : (
                <div className="relative w-full h-4 sm:h-[18px] bg-[#140D07] border border-[#8A6424] overflow-hidden mt-0.5">
                  <div
                    className="h-full bg-gradient-to-r from-[#D97706] to-[#FACC15] transition-[width] duration-200"
                    style={{ width: `${questPct}%` }}
                  />
                  <span className="absolute inset-0 flex items-center justify-center font-mono-num text-[11px] sm:text-xs font-bold text-[#FFF9E6] drop-shadow-[1px_1px_0_#140D07]">
                    {formatNumber(Math.min(quest.progress, quest.target))} / {formatNumber(quest.target)}
                  </span>
                </div>
              )}
              {quest.metric === 'taps' && !questDone && (
                <div className="text-[8px] sm:text-[9px] font-pixel text-[#B8FF7A] leading-none pt-0.5">
                  {t(lang, 'tap_bay_prompt')}
                </div>
              )}
            </div>

            {/* Right square icon buttons (Cash Out · Goals · Shop) */}
            <div className="flex flex-col items-end gap-1.5 shrink-0">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={onOpenCashOut}
                  title="SAT Cash Out Wallet"
                  aria-label="Open cash out wallet"
                  className="game-btn btn-lime w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center"
                >
                  <Wallet className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onOpenMissions}
                  title="Daily & Weekly Missions"
                  aria-label="Open missions"
                  className="game-btn btn-cream w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center"
                >
                  <Trophy className="w-4 h-4 text-[#B45309]" />
                </button>
                <button
                  type="button"
                  onClick={onOpenShop}
                  title="Shop & Free Ads"
                  aria-label="Open shop"
                  className="game-btn btn-cream hidden sm:flex w-9 h-9 items-center justify-center"
                >
                  <ShoppingCart className="w-4 h-4 text-[#0369A1]" />
                </button>
              </div>
              <div className="hidden sm:flex pixel-plaque px-2 py-1 text-[10px] font-pixel text-[#FFE29A] whitespace-nowrap">
                TAP +{formatNumber(tapPower)}
              </div>
            </div>
          </div>

          {/* Bottom Row: AdMob 2X / 3X Boosts + Buy Amount segmented control */}
          <div className="relative z-10 flex items-center justify-between gap-1.5 sm:gap-2 flex-wrap sm:flex-nowrap">
            <button
              type="button"
              data-tutorial="ad-boosts"
              onClick={() => onWatchRewardedAd('double_production')}
              className="game-btn btn-lime px-2 sm:px-3 h-8 text-[9px] sm:text-[10px] font-pixel font-bold flex items-center gap-1 whitespace-nowrap"
              title="Watch rewarded video for 15 minutes of 2x income"
            >
              <PlaySquare className="w-3.5 h-3.5 shrink-0" />
              <span>
                {doubleLeft > 0 ? `2X · ${formatClock(doubleLeft)}` : (
                  <>
                    <span className="sm:hidden">AD 2X</span>
                    <span className="hidden sm:inline">AD · 2X INCOME</span>
                  </>
                )}
              </span>
            </button>

            <div className="flex items-center gap-0.5 p-0.5 bg-[#2A1D12]/90 border-2 border-[#120B05] shadow-[inset_0_0_0_1px_#F2B738] shrink-0">
              {([1, 10, 100, 'max'] as const).map((amt) => {
                const active = state.settings.buyAmount === amt;
                return (
                  <button
                    key={String(amt)}
                    type="button"
                    onClick={() => onChangeBuyAmount(amt)}
                    className={`px-1.5 sm:px-2.5 py-1 text-[9px] sm:text-[10px] font-pixel font-bold whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-[#FFE066] text-[#241504]'
                        : 'text-[#F5E8CE] hover:text-[#FFE066]'
                    }`}
                  >
                    {amt === 'max' ? 'MAX' : `x${amt}`}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => onWatchRewardedAd('overdrive')}
              className="game-btn btn-sky px-2 sm:px-3 h-8 text-[9px] sm:text-[10px] font-pixel font-bold flex items-center gap-1 whitespace-nowrap"
              title="Watch rewarded video for 5 minutes of 3x overdrive"
            >
              <Zap className="w-3.5 h-3.5 shrink-0" />
              <span>
                {overdriveLeft > 0 ? `3X · ${formatClock(overdriveLeft)}` : (
                  <>
                    <span className="sm:hidden">AD 3X</span>
                    <span className="hidden sm:inline">AD · 3X SURGE</span>
                  </>
                )}
              </span>
            </button>
          </div>
        </div>

        {/* Underground Textured Mining Floors */}
        <div className="flex flex-col divide-y-4 divide-[#3D2512]">
          {visibleFloors.map((floor) => {
            const fState = state.floors[floor.id];
            const unlocked = Boolean(fState?.unlocked);
            const level = fState?.level || 0;
            const prevUnlocked = floor.id === 1 || Boolean(state.floors[floor.id - 1]?.unlocked);
            const canUnlock = !unlocked && prevUnlocked && state.coins >= floor.unlockCost;
            const prod = getFloorProductionPerSec(state, floor.id, nowMs);

            const buyInfo = unlocked
              ? getResolvedBuyQuantity(state, floor.id)
              : { quantity: 1, cost: floor.unlockCost, canAfford: canUnlock };

            const assignedWorkerState = Object.values(state.workers).find(
              (w) => w.assignedFloorId === floor.id
            );
            const assignedWorkerDef = assignedWorkerState
              ? WORKERS.find((w) => w.id === assignedWorkerState.id)
              : undefined;

            const milestoneProg = unlocked ? ((level % 15) / 15) * 100 : 0;

            return (
              <section
                key={floor.id}
                data-testid={`floor-row-${floor.id}`}
                className="grid grid-cols-1 md:grid-cols-[1fr_248px] lg:grid-cols-[1fr_268px] overflow-hidden bg-[#4A321F]"
              >
                {/* Left: Real Textured Pixel-Art Mining Bay */}
                <div
                  data-tutorial={floor.id === 1 ? 'floor-1' : undefined}
                  className={`relative min-w-0 ${unlocked ? 'h-[96px] sm:h-[164px]' : 'h-[86px] sm:h-[156px]'}`}
                >
                  <MiningFloorCanvas
                    floor={floor}
                    unlocked={unlocked}
                    level={level}
                    hasWorker={Boolean(assignedWorkerDef)}
                    boostMultiplier={boostMult}
                    pulseCounter={pulseCounters[floor.id] || 0}
                    onMineTap={(cx, cy) => handleFloorCanvasTap(floor.id, cx, cy)}
                  />

                  {/* Crisp Gold-Beveled Floor Level & Output Plaques (clean & uncluttered on phones!) */}
                  {unlocked ? (
                    <div className="pointer-events-none absolute top-2 left-8 sm:left-16 flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <div className="pixel-plaque px-2.5 sm:px-3 py-1 sm:py-1.5 flex flex-col leading-none">
                        <span className="text-[9px] sm:text-[10px] font-pixel font-bold text-[#FFF9E6]">
                          Lvl {level}
                        </span>
                        <div className="w-12 sm:w-16 h-1.5 mt-1 bg-[#140D07] border border-[#5C4422] overflow-hidden">
                          <div
                            className="h-full bg-[#D946EF]"
                            style={{ width: `${milestoneProg === 0 && level > 0 ? 100 : milestoneProg}%` }}
                          />
                        </div>
                      </div>

                      <div className="pixel-plaque px-2.5 sm:px-3 py-1 sm:py-1.5 flex items-center gap-1.5 leading-none">
                        <CoinIcon className="w-3.5 h-3.5 shrink-0" />
                        <span className="font-mono-num text-base font-bold text-[#FFE899]">
                          {formatRate(prod)}
                        </span>
                      </div>

                      <span className="hidden sm:inline px-2 py-0.5 bg-[#1B130B]/80 border border-[#6E4F27] text-[10px] font-pixel font-bold text-[#FFF9E6]">
                        F{floor.id} · {floor.name}
                      </span>

                      {floor.id === 1 && (state.stats.totalTaps < 6 || (quest.metric === 'taps' && !questDone)) && (
                        <span className="px-2 py-0.5 bg-[#1A3314]/95 border-2 border-[#A3FF52] text-[9px] sm:text-[10px] font-pixel font-bold text-[#D9FFB3] animate-pulse shadow-lg">
                          👆 {t(lang, 'tap_bay_prompt')}
                        </span>
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="hidden sm:flex pointer-events-none absolute top-2.5 left-16 items-center gap-2">
                        <div className="pixel-plaque px-3 py-1.5 text-[10px] font-pixel font-bold text-[#FFF9E6]">
                          F{floor.id} LOCKED
                        </div>
                        <div className="pixel-plaque px-3 py-1.5 text-[10px] font-pixel font-bold text-[#FFE899]">
                          {floor.name}
                        </div>
                      </div>
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                        <div className="pixel-plaque flex items-center gap-2 px-3 py-1.5 text-[10px] sm:text-[11px] font-pixel text-[#FFF9E6]">
                          <Lock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#FFE066]" />
                          <span>
                            {prevUnlocked
                              ? `F${floor.id} · EXCAVATE ${formatNumber(floor.unlockCost)}`
                              : `F${floor.id} · CLEAR F${floor.id - 1}`}
                          </span>
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* Right: Textured Timber-Stone Control Bay + Juicy Lime-Green UPGRADE Button */}
                <div className="mine-control-bay px-3 py-2.5 border-t-2 md:border-t-0 md:border-l-4 border-[#2B1B0E] flex flex-col justify-between gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-pixel font-bold text-[#FFF9E6] truncate drop-shadow-[1px_1px_0_#1B1108]">
                        {floor.machineName}
                      </div>
                      <div className="text-[9px] font-pixel text-[#FFE29A] truncate">
                        {floor.coinSymbol} · {floor.subtitle}
                      </div>
                    </div>
                    {unlocked ? (
                      <button
                        type="button"
                        onClick={onOpenWorkers}
                        className="game-btn btn-cream flex items-center gap-1 px-2 py-1 text-[9px] font-pixel font-bold shrink-0"
                        title="Manage floor worker"
                      >
                        {assignedWorkerDef ? (
                          <>
                            <PixelSprite
                              sprite={WORKER_PIXEL_SPRITES[assignedWorkerDef.id] || WORKER_PIXEL_SPRITES.default}
                              size={20}
                              className="border border-[#1A1006]"
                            />
                            <span className="max-w-[54px] truncate">
                              {assignedWorkerDef.name.split(' ')[0]}
                            </span>
                          </>
                        ) : (
                          <>
                            <User className="w-3.5 h-3.5 shrink-0" />
                            <span>Crew</span>
                          </>
                        )}
                      </button>
                    ) : null}
                  </div>

                  {/* Primary Action: Juicy Lime-Green Upgrade or Bright Gold Unlock */}
                  {unlocked ? (
                    <button
                      type="button"
                      data-testid={`upgrade-floor-${floor.id}`}
                      data-tutorial={floor.id === 1 ? 'upgrade-1' : undefined}
                      disabled={!buyInfo.canAfford}
                      onClick={() => onUpgradeFloor(floor.id)}
                      className={`game-btn w-full h-11 px-3 text-[11px] font-pixel font-bold flex items-center justify-between gap-2 whitespace-nowrap ${
                        buyInfo.canAfford ? 'btn-lime' : 'bg-[#695B4E] text-[#DFD5C7]'
                      }`}
                    >
                      <span className="flex items-center gap-1">
                        <ArrowUp className="w-4 h-4 shrink-0" />
                        <span>{t(lang, 'upgrade_plus')} +{buyInfo.quantity}</span>
                      </span>
                      <span className="flex items-center gap-1 font-mono-num text-lg leading-none">
                        <CoinIcon className="w-4 h-4" />
                        {formatNumber(buyInfo.cost)}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-testid={`unlock-floor-${floor.id}`}
                      disabled={!canUnlock}
                      onClick={() => onUnlockFloor(floor.id)}
                      className={`game-btn w-full h-11 px-3 text-[11px] font-pixel font-bold flex items-center justify-between gap-2 whitespace-nowrap ${
                        canUnlock ? 'btn-gold' : 'bg-[#695B4E] text-[#DFD5C7]'
                      }`}
                    >
                      <span>{t(lang, 'unlock_bay')}</span>
                      <span className="flex items-center gap-1 font-mono-num text-lg leading-none">
                        <CoinIcon className="w-4 h-4" />
                        {formatNumber(floor.unlockCost)}
                      </span>
                    </button>
                  )}
                </div>
              </section>
            );
          })}
        </div>

        {highestUnlocked + 4 < FLOORS.length && (
          <div className="py-4 text-center text-xs font-pixel text-[#FFE29A] bg-[#3E2A1A] border-t-4 border-[#2B1B0E]">
            {FLOORS.length - (highestUnlocked + 4)} deeper floors await below Floor{' '}
            {highestUnlocked + 4} (up to Floor {FLOORS.length}: {FLOORS[FLOORS.length - 1].name})
          </div>
        )}
      </div>

      {/* Floating tap coin popups */}
      {pops.map((p) => (
        <div
          key={p.id}
          className="float-coin-pop fixed z-40 font-mono-num font-bold text-xl text-[#FFE875] drop-shadow-[2px_2px_0_#140C05]"
          style={{ left: p.x, top: p.y - 14 }}
        >
          {p.text}
        </div>
      ))}
    </div>
  );
};
