import React, { useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  Globe,
  Lock,
  PlaySquare,
  User,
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
import type { GameState, NavTab } from '../game/types';
import { CoinIcon, CryptoCoinImage, SatCoinIcon } from './CryptoIcons';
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
  onNavigateTab: (tab: NavTab) => void;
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
  onOpenStats: _onOpenStats,
  onOpenMissions,
  onOpenShop: _onOpenShop,
  onOpenCashOut: _onOpenCashOut,
  onOpenLeaderboard,
  onNavigateTab,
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
        <div className="relative w-full min-h-[154px] sm:min-h-[176px] overflow-hidden border-b-4 border-[#3D2512] flex flex-col justify-between gap-3 p-3 sm:p-4">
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
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/18 via-transparent to-black/26" />

          {/* Clean Top HUD Row (Leaderboard + Active SAT Quest Card) */}
          <div className="relative z-10 flex items-start justify-between gap-3">
            {/* Left: Leaderboard button */}
            <div className="flex items-start shrink-0">
              <button
                type="button"
                onClick={onOpenLeaderboard}
                title="Global Leaderboard"
                aria-label="Open leaderboard"
                className="game-btn btn-cream w-9 h-9 flex items-center justify-center"
              >
                <Globe className="w-4 h-4 text-[#0369A1]" />
              </button>
            </div>

            {/* Center Gold-Beveled Obsidian Active Mission / SAT Quest Card (matches reference!) */}
            <div
              data-testid="hud-quest-card"
              data-tutorial="quest-card"
              className={`relative flex-1 max-w-md gui-mission-bg px-3 sm:px-4 py-2 sm:py-2.5 flex flex-col items-center gap-1.5 text-center min-w-0 transition-shadow ${
                questDone ? 'ring-2 ring-[#A3FF52] shadow-[0_0_18px_rgba(163,255,82,0.55)]' : ''
              }`}
            >
              {/* Small reference info pip in top-left corner */}
              <button
                type="button"
                onClick={onOpenMissions}
                aria-label="Mission info"
                className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-[#FFF9E6] border-2 border-[#140C05] text-[#140C05] text-[9px] font-pixel font-bold flex items-center justify-center shadow"
              >
                i
              </button>

              <button
                type="button"
                onClick={onOpenMissions}
                className="flex items-center justify-center gap-1.5 sm:gap-2 flex-wrap leading-none hover:brightness-110"
                title="View full 8-step SAT Quest Cycle"
              >
                <span className="text-[10px] sm:text-xs font-pixel font-bold text-[#FFF9E6] gui-text-outline">
                  {quest.title}
                </span>
                <span className="text-[9px] sm:text-[11px] font-pixel font-bold text-[#FFE29A]">
                  {quest.detail}
                </span>
                <span className="inline-flex items-center gap-0.5 text-[10px] sm:text-xs font-mono-num font-bold text-[#FB923C]">
                  <SatCoinIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  +{quest.rewardSat}
                </span>
              </button>

              {questDone ? (
                <div className="w-full flex items-center justify-center gap-1.5 pt-0.5">
                  <button
                    type="button"
                    data-testid="claim-quest-button"
                    onClick={() => onClaimQuest(false)}
                    className="game-btn btn-lime flex-1 max-w-[144px] h-7 sm:h-8 px-2 text-[9px] sm:text-[10px] font-pixel font-bold whitespace-nowrap"
                  >
                    {t(lang, 'quest_claim')} +{quest.rewardSat} SAT
                  </button>
                  <button
                    type="button"
                    data-testid="claim-quest-double-button"
                    onClick={() => onClaimQuest(true)}
                    className="game-btn btn-sky flex-1 max-w-[136px] h-7 sm:h-8 px-2 text-[9px] sm:text-[10px] font-pixel font-bold flex items-center justify-center gap-1 whitespace-nowrap"
                  >
                    <PlaySquare className="w-3 h-3 shrink-0" />
                    <span>{t(lang, 'quest_double_ad')} (+{quest.rewardSat * 2})</span>
                  </button>
                </div>
              ) : (
                <div className="w-full flex items-center gap-1.5 mt-0.5">
                  <div className="relative flex-1 h-4 sm:h-[20px] rounded-full bg-[#24160A] border-2 border-[#8A6424] overflow-hidden shadow-inner">
                    <div
                      className="h-full rounded-full bg-gradient-to-b from-[#FFE066] via-[#F59E0B] to-[#D97706] transition-[width] duration-200"
                      style={{ width: `${Math.max(questPct > 0 ? 6 : 0, questPct)}%` }}
                    />
                    <span className="absolute inset-0 flex items-center justify-center font-mono-num text-[12px] sm:text-[13px] font-bold text-[#FFF9E6] gui-text-outline">
                      {formatNumber(Math.min(quest.progress, quest.target))} / {formatNumber(quest.target)}
                    </span>
                  </div>
                  {(quest.metric === 'research' ||
                    quest.metric === 'workers' ||
                    quest.metric === 'ads') && (
                    <button
                      type="button"
                      onClick={() => {
                        if (quest.metric === 'research') onNavigateTab('research');
                        else if (quest.metric === 'workers') onNavigateTab('empire');
                        else onNavigateTab('shop');
                      }}
                      className="game-btn btn-gold h-6 px-2 text-[8px] sm:text-[9px] font-pixel font-bold flex items-center gap-0.5 whitespace-nowrap shrink-0"
                    >
                      <span>{t(lang, 'go_btn')}</span>
                      <ArrowRight className="w-2.5 h-2.5" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Right spacer so Mission card remains centered */}
            <div className="hidden sm:block w-9 shrink-0" aria-hidden="true" />
          </div>

          {/* Bottom Row: Symmetrical Glossy Lime-Green AD Boosts + Rounded Buy Amount Segmented Bar */}
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="order-2 sm:order-1 grid grid-cols-2 sm:flex items-center gap-2">
              <button
                type="button"
                data-tutorial="ad-boosts"
                onClick={() => onWatchRewardedAd('double_production')}
                className="game-btn btn-lime relative px-2.5 sm:px-3.5 h-9 text-[9px] sm:text-[10px] font-pixel font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
                title="Watch rewarded video for 15 minutes of 2x income"
              >
                <span className="px-1 py-0.5 rounded bg-[#FFF9E6] border border-[#102405] text-[7px] leading-none text-[#166534]">
                  AD
                </span>
                <span className="text-[#FFF9E6] gui-text-outline">
                  {doubleLeft > 0 ? `2X · ${formatClock(doubleLeft)}` : (
                    <>
                      <span className="sm:hidden">x2 SPEED</span>
                      <span className="hidden sm:inline">x2 SPEED · +15m</span>
                    </>
                  )}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onWatchRewardedAd('overdrive')}
                className="game-btn btn-lime relative px-2.5 sm:px-3.5 h-9 text-[9px] sm:text-[10px] font-pixel font-bold flex items-center justify-center gap-1.5 whitespace-nowrap sm:hidden"
                title="Watch rewarded video for 5 minutes of 3x overdrive"
              >
                <span className="px-1 py-0.5 rounded bg-[#FFF9E6] border border-[#102405] text-[7px] leading-none text-[#166534]">
                  AD
                </span>
                <Zap className="w-3.5 h-3.5 shrink-0 text-[#FFF9E6] drop-shadow-[1px_1px_0_#0F2B04]" />
                <span className="text-[#FFF9E6] gui-text-outline">
                  {overdriveLeft > 0 ? `3X · ${formatClock(overdriveLeft)}` : 'SURGE 3X'}
                </span>
              </button>
            </div>

            <div className="order-1 sm:order-2 self-center flex items-center gap-0.5 p-1 rounded-xl bg-[#1A1109]/92 border-2 border-[#0D0804] shadow-[inset_0_0_0_1.5px_#F2B738] shrink-0">
              {([1, 10, 100, 'max'] as const).map((amt) => {
                const active = state.settings.buyAmount === amt;
                return (
                  <button
                    key={String(amt)}
                    type="button"
                    onClick={() => onChangeBuyAmount(amt)}
                    className={`px-2.5 py-1 rounded-lg text-[9px] sm:text-[10px] font-pixel font-bold whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-gradient-to-b from-[#FFE675] to-[#F59E0B] text-[#241504] shadow-sm'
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
              className="order-3 hidden sm:flex game-btn btn-lime relative px-3.5 h-9 text-[10px] font-pixel font-bold items-center justify-center gap-1.5 whitespace-nowrap"
              title="Watch rewarded video for 5 minutes of 3x overdrive"
            >
              <span className="px-1 py-0.5 rounded bg-[#FFF9E6] border border-[#102405] text-[7px] leading-none text-[#166534]">
                AD
              </span>
              <Zap className="w-3.5 h-3.5 shrink-0 text-[#FFF9E6] drop-shadow-[1px_1px_0_#0F2B04]" />
              <span className="text-[#FFF9E6] gui-text-outline">
                {overdriveLeft > 0 ? `3X · ${formatClock(overdriveLeft)}` : 'POWER SURGE 3X'}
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

                  {/* Minimal Clean Floor Plaques (LVL + Output only — airy arcade look) */}
                  {unlocked ? (
                    <div className="pointer-events-none absolute top-2.5 left-3 sm:left-6 flex items-center gap-2">
                      <div className="gui-lvl-pill px-2.5 sm:px-3 py-1 flex flex-col leading-none min-w-[66px] sm:min-w-[78px]">
                        <span className="text-[9px] sm:text-[10px] font-pixel font-bold text-[#FFF9E6] gui-text-outline text-center">
                          LVL {level}
                        </span>
                        <div className="w-full h-1.5 mt-0.5 rounded-full bg-[#3A1D06] border border-[#140A02] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#A3FF52] to-[#34D399]"
                            style={{ width: `${milestoneProg === 0 && level > 0 ? 100 : Math.max(8, milestoneProg)}%` }}
                          />
                        </div>
                      </div>

                      <div className="pixel-plaque px-2.5 sm:px-3 py-1 flex items-center gap-1.5 leading-none">
                        <CoinIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                        <span className="font-mono-num text-base sm:text-lg font-bold text-[#8BF03B] gui-text-outline">
                          {formatRate(prod)}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <div className="pixel-plaque flex items-center gap-2 px-3.5 py-2 text-[10px] sm:text-[11px] font-pixel text-[#FFF9E6]">
                        <Lock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#FFE066]" />
                        <span>
                          {prevUnlocked
                            ? `${formatNumber(floor.unlockCost)}`
                            : `F${floor.id}`}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Right: Clean Timber-Stone Control Bay (Crypto emblem icon, NO subtitle phrases!) */}
                <div className="mine-control-bay px-3.5 py-3 border-t-2 md:border-t-0 md:border-l-4 border-[#2B1B0E] flex flex-col justify-between gap-2.5">
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="shrink-0 w-9 h-9 rounded-xl bg-[#1A1109]/85 border-2 border-[#C98A1C]/70 flex items-center justify-center shadow-inner">
                        <CryptoCoinImage symbol={floor.coinSymbol} size={24} />
                      </div>
                      <div className="text-[11px] sm:text-xs font-pixel font-bold text-[#FFF9E6] truncate drop-shadow-[1px_1px_0_#1B1108]">
                        {floor.machineName}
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
