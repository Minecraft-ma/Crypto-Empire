import React, { useState } from 'react';
import { Award, Cloud, Sparkles, TrendingUp, Trophy, Users } from 'lucide-react';
import { FLOORS, PRESTIGE_UPGRADES, WORKERS } from '../game/data';
import {
  calculatePrestigeTokensEarned,
  getPrestigeUpgradeCost,
  getWorkerEffectiveBonus,
  getWorkerLevelCost,
  getWorkerPromoteGemCost,
  PRESTIGE_BASE_THRESHOLD,
} from '../game/engine';
import { formatNumber } from '../game/format';
import { rewardRepository } from '../game/repository';
import { WORKER_PIXEL_SPRITES } from '../game/pixelSprites';
import type { GameState } from '../game/types';
import { CoinIcon, GemIcon, HubIcon, TokenIcon } from './CryptoIcons';
import { PixelSprite } from './PixelSprite';

export type EmpireSubTab = 'workers' | 'prestige' | 'hub' | 'social';

interface EmpireViewProps {
  state: GameState;
  initialSubTab?: EmpireSubTab;
  userEmail?: string | null;
  cloudStatus?: string;
  onSignIn?: () => void;
  onSyncNow?: () => void;
  onOpenLeaderboard?: () => void;
  onRecruitWorker: (workerId: string) => void;
  onLevelWorker: (workerId: string) => void;
  onPromoteWorker: (workerId: string) => void;
  onAssignWorker: (workerId: string, floorId: number | null) => void;
  onPrestigeConfirm: () => void;
  onBuyPrestigeUpgrade: (upgradeId: string) => void;
}

const RARITY_COLOR: Record<string, string> = {
  common: '#C8BCAE',
  rare: '#60A5FA',
  epic: '#F472B6',
  legendary: '#FBBF24',
};

export const EmpireView: React.FC<EmpireViewProps> = ({
  state,
  initialSubTab = 'workers',
  userEmail = null,
  cloudStatus = 'SIGN IN REQUIRED',
  onSignIn,
  onSyncNow,
  onOpenLeaderboard,
  onRecruitWorker,
  onLevelWorker,
  onPromoteWorker,
  onAssignWorker,
  onPrestigeConfirm,
  onBuyPrestigeUpgrade,
}) => {
  const [subTab, setSubTab] = useState<EmpireSubTab>(initialSubTab);
  const [showPrestigeDialog, setShowPrestigeDialog] = useState(false);

  const unlockedFloors = FLOORS.filter((f) => state.floors[f.id]?.unlocked);
  const tokensPreview = calculatePrestigeTokensEarned(state);
  const hubHistory = rewardRepository.getHistory(state);

  return (
    <div className="w-full h-full overflow-y-auto mine-scroll p-3 sm:p-5 pixel-stone-bg">
      <div className="max-w-6xl mx-auto space-y-4">
        {/* Header & Sub-tab Segmented Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3">
          <h2 className="font-display font-bold text-base sm:text-xl tracking-wide text-[#F5F0E6]">
            Empire
          </h2>
          <div className="grid grid-cols-4 sm:flex items-center gap-1 p-1 bg-[#241F1B] border-2 border-[#140E08] w-full sm:w-auto">
            {(
              [
                ['workers', 'Workers', 'Crew'],
                ['prestige', 'Prestige', 'Reset'],
                ['hub', 'HUB Rewards', 'HUB'],
                ['social', 'Profile & Rank', 'Rank'],
              ] as [EmpireSubTab, string, string][]
            ).map(([id, fullLabel, shortLabel]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSubTab(id)}
                className={`px-1.5 sm:px-3 py-2 sm:py-1.5 text-[10px] sm:text-xs font-pixel font-bold whitespace-nowrap transition-colors ${
                  subTab === id
                    ? 'bg-[#FFE066] text-[#1C140A]'
                    : 'text-[#E0D4BE] hover:text-[#FFF9E6]'
                }`}
              >
                <span className="sm:hidden">{shortLabel}</span>
                <span className="hidden sm:inline">{fullLabel}</span>
              </button>
            ))}
          </div>
        </div>

        {/* WORKERS TAB */}
        {subTab === 'workers' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs font-sans text-[#CFC4B2] px-1">
              <span>
                Hired: <strong className="text-[#FFF9E6] font-mono-num">{Object.keys(state.workers).length} / {WORKERS.length}</strong>
              </span>
              <span>
                Available now:{' '}
                <strong className="text-[#8BF03B] font-mono-num">
                  {WORKERS.filter((w) => !state.workers[w.id] && state.coins >= w.hireCostCoins && state.gems >= w.hireCostGems).length}
                </strong>
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...WORKERS]
              .sort((a, b) => {
                const aOwned = state.workers[a.id] ? 0 : 1;
                const bOwned = state.workers[b.id] ? 0 : 1;
                if (aOwned !== bOwned) return aOwned - bOwned;
                const aAfford =
                  !state.workers[a.id] && state.coins >= a.hireCostCoins && state.gems >= a.hireCostGems
                    ? 0
                    : 1;
                const bAfford =
                  !state.workers[b.id] && state.coins >= b.hireCostCoins && state.gems >= b.hireCostGems
                    ? 0
                    : 1;
                if (aAfford !== bAfford) return aAfford - bAfford;
                if ((a.hireCostGems > 0) !== (b.hireCostGems > 0)) {
                  return a.hireCostGems > 0 ? 1 : -1;
                }
                return a.hireCostCoins - b.hireCostCoins || a.hireCostGems - b.hireCostGems;
              })
              .map((w) => {
              const owned = state.workers[w.id];
              const canHire =
                !owned && state.coins >= w.hireCostCoins && state.gems >= w.hireCostGems;
              const lvlCost = owned ? getWorkerLevelCost(w.id, owned.level) : 0;
              const promoteCost = owned ? getWorkerPromoteGemCost(owned.promotion) : 0;
              const effBonus = owned ? Math.round(getWorkerEffectiveBonus(state, w.id) * 100) : 0;

              return (
                <div
                  key={w.id}
                  className={`rounded-2xl p-4 border-2 flex flex-col gap-3 transition-all ${
                    owned
                      ? 'bg-[#2B2010]/95 border-[#F59E0B]'
                      : canHire
                      ? 'bg-[#14301A]/95 border-[#70E338]'
                      : 'bg-[#1E1A16]/95 border-[#463A2E]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-16 h-16 rounded-xl bg-[#120E0B] border-2 border-[#0A0705] shadow-[inset_1px_1px_0_#3A3229] flex items-center justify-center shrink-0 overflow-hidden">
                      <PixelSprite
                        sprite={WORKER_PIXEL_SPRITES[w.id] || WORKER_PIXEL_SPRITES.default}
                        size={56}
                        label={`${w.name} pixel portrait`}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-sans text-sm font-extrabold text-[#FFF9E6] truncate">
                          {w.name}
                        </span>
                        <span className="text-[10px] font-sans font-bold uppercase shrink-0" style={{ color: RARITY_COLOR[w.rarity] }}>
                          {w.rarity}
                        </span>
                      </div>
                      <div className="font-sans text-xs text-[#CFC4B2] truncate mt-0.5">
                        {w.title}
                      </div>
                      {owned && (
                        <div className="mt-1 font-mono-num text-sm font-bold text-[#8BF03B] leading-none">
                          Lv.{owned.level} · T{owned.promotion + 1} · +{effBonus}%
                        </div>
                      )}
                    </div>
                  </div>

                  <p className="font-sans text-xs text-[#D8CDBE] leading-snug">{w.skillDescription}</p>

                  {!owned ? (
                    <button
                      type="button"
                      data-testid={`hire-${w.id}`}
                      disabled={!canHire}
                      onClick={() => onRecruitWorker(w.id)}
                      className={`game-btn mt-auto h-10 px-3 text-xs font-sans font-extrabold flex items-center justify-center gap-1.5 ${
                        canHire ? 'btn-lime' : 'bg-[#302923] text-[#9E9283]'
                      }`}
                    >
                      <span>Recruit</span>
                      <span aria-hidden="true">·</span>
                      {w.hireCostGems > 0 ? (
                        <span className="flex items-center gap-1 font-mono-num">
                          <GemIcon className="w-3.5 h-3.5" />
                          {w.hireCostGems}
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 font-mono-num">
                          <CoinIcon className="w-3.5 h-3.5" />
                          {formatNumber(w.hireCostCoins)}
                        </span>
                      )}
                    </button>
                  ) : (
                    <div className="mt-auto space-y-2">
                      {w.bonusScope === 'floor' && (
                        <label className="flex items-center justify-between gap-2 text-xs font-sans text-[#CFC4B2]">
                          <span>Assigned Bay</span>
                          <select
                            value={owned.assignedFloorId ?? ''}
                            onChange={(e) =>
                              onAssignWorker(w.id, e.target.value ? Number(e.target.value) : null)
                            }
                            className="bg-[#161310] border border-[#443B32] rounded-lg px-2 py-1 text-xs text-[#F5F0E6]"
                          >
                            <option value="">Unassigned</option>
                            {unlockedFloors.map((f) => (
                              <option key={f.id} value={f.id}>
                                Floor {f.id}: {f.name}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={state.coins < lvlCost}
                          onClick={() => onLevelWorker(w.id)}
                          className={`game-btn flex-1 h-9 text-xs font-sans font-extrabold flex items-center justify-center gap-1 ${
                            state.coins >= lvlCost
                              ? 'btn-gold'
                              : 'bg-[#302923] text-[#9E9283]'
                          }`}
                        >
                          <span>Lv+1</span>
                          <span className="font-mono-num">({formatNumber(lvlCost)})</span>
                        </button>
                        <button
                          type="button"
                          disabled={owned.promotion >= 3 || state.gems < promoteCost}
                          onClick={() => onPromoteWorker(w.id)}
                          className={`game-btn px-3 h-9 text-xs font-sans font-extrabold flex items-center gap-1 ${
                            owned.promotion < 3 && state.gems >= promoteCost
                              ? 'btn-sky'
                              : 'bg-[#302923] text-[#9E9283]'
                          }`}
                        >
                          <TrendingUp className="w-3.5 h-3.5" />
                          <span>{owned.promotion >= 3 ? 'Max' : `${promoteCost}g`}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
            </div>
          </div>
        )}

        {/* PRESTIGE TAB */}
        {subTab === 'prestige' && (
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.35fr] gap-5">
            <section className="p-5 rounded-lg border border-[#F97316]/40 bg-[#231B16] space-y-4">
              <div className="flex items-center gap-3">
                <TokenIcon className="w-10 h-10 shrink-0" />
                <div>
                  <h3 className="font-display font-bold text-2xl text-[#FFE2C2]">
                    Empire Prestige
                  </h3>
                  <p className="text-xs text-[#C9B39E]">
                    Available Balance:{' '}
                    <span className="font-mono-num font-bold text-[#FDBA74]">
                      {state.empireTokens} Empire Tokens
                    </span>
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded bg-[#18120F] border border-[#3E3026] space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#A89D8E]">Current Run Earnings</span>
                  <span className="font-mono-num text-[#F5F0E6]">
                    {formatNumber(state.runCoinsEarned)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#A89D8E]">Tokens Claimable on Reset</span>
                  <span className="font-mono-num font-bold text-[#FB923C]">
                    +{tokensPreview}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#A89D8E]">Passive Output Bonus per Token</span>
                  <span className="font-mono-num text-[#34D399]">+3%</span>
                </div>
              </div>

              <p className="text-xs text-[#A89D8E] leading-relaxed">
                Reach {formatNumber(PRESTIGE_BASE_THRESHOLD)} coins earned in the current run to unlock Empire Tokens.
              </p>

              <button
                type="button"
                disabled={tokensPreview <= 0}
                onClick={() => setShowPrestigeDialog(true)}
                className={`game-btn w-full h-10 rounded font-bold text-sm ${
                  tokensPreview > 0
                    ? 'bg-[#F97316] hover:bg-[#FB923C] text-[#1A0D04]'
                    : 'bg-[#332922] text-[#9E9283]'
                }`}
              >
                {tokensPreview > 0
                  ? `Reset for +${tokensPreview} Empire Tokens`
                  : `Need ${formatNumber(PRESTIGE_BASE_THRESHOLD)} Run Coins`}
              </button>
            </section>

            <section className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#B4A796]">
                Permanent Empire Upgrades
              </h3>
              <div className="divide-y divide-[#332C25] border border-[#3E362E] rounded-lg bg-[#211C18] overflow-hidden">
                {PRESTIGE_UPGRADES.map((u) => {
                  const lvl = state.prestigeLevels[u.id] || 0;
                  const maxed = lvl >= u.maxLevel;
                  const cost = getPrestigeUpgradeCost(u.id, lvl);
                  const canBuy = !maxed && state.empireTokens >= cost;

                  return (
                    <div key={u.id} className="px-4 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#F5F0E6]">
                          {u.name}{' '}
                          <span className="font-mono-num text-xs text-[#FDBA74]">
                            Lv.{lvl}/{u.maxLevel}
                          </span>
                        </div>
                        <div className="text-xs text-[#A89D8E]">{u.description}</div>
                      </div>
                      <button
                        type="button"
                        disabled={!canBuy}
                        onClick={() => onBuyPrestigeUpgrade(u.id)}
                        className={`game-btn px-3.5 h-9 rounded text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                          canBuy
                            ? 'bg-[#F97316] hover:bg-[#FB923C] text-[#1A0D04]'
                            : 'bg-[#302923] text-[#9E9283]'
                        }`}
                      >
                        <TokenIcon className="w-3.5 h-3.5" />
                        <span className="font-mono-num">{maxed ? 'MAX' : cost}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* HUB VIRTUAL REWARDS TAB */}
        {subTab === 'hub' && (
          <div className="space-y-4">
            <div className="p-5 rounded-lg border border-[#34D399]/35 bg-[#192420] flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <HubIcon className="w-10 h-10 shrink-0" />
                <div>
                  <div className="text-xs uppercase tracking-wider text-[#9BD8BE]">
                    Virtual HUB Reward Points
                  </div>
                  <div className="font-mono-num text-3xl font-bold text-[#D1FAE5]">
                    {formatNumber(state.hubPoints)}
                  </div>
                </div>
              </div>
              <p className="text-xs text-[#A5CEBC] max-w-md leading-relaxed">
                HUB points are virtual, non-redeemable in-game rewards with no monetary value. A future verified backend reward service can plug into the repository layer without exposing API keys client-side.
              </p>
            </div>

            <div className="border border-[#3E362E] rounded-lg bg-[#211C18] overflow-hidden">
              <div className="px-4 py-2.5 border-b border-[#332C25] text-xs font-semibold uppercase tracking-wider text-[#B4A796]">
                Reward Earning History
              </div>
              {hubHistory.length === 0 ? (
                <div className="p-6 text-center text-sm text-[#9E9283]">
                  Claim Daily, Weekly, or Achievement missions to record virtual HUB entries here.
                </div>
              ) : (
                <div className="divide-y divide-[#2E2822] max-h-72 overflow-y-auto mine-scroll">
                  {hubHistory.map((tx) => (
                    <div
                      key={tx.id}
                      className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-[#F5F0E6] truncate">{tx.source}</div>
                        <div className="text-[#9E9283]">
                          {new Date(tx.timestamp).toLocaleString()} · Recorded (Virtual Only)
                        </div>
                      </div>
                      <span className="font-mono-num font-bold text-[#6EE7B7] shrink-0">
                        +{tx.amount} HUB
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* PROFILE & CLOUD RANK TAB */}
        {subTab === 'social' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <section className="p-5 rounded-lg border border-[#3E362E] bg-[#211C18] space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-md bg-[#2F271E] border border-[#F5A623]/50 flex items-center justify-center">
                  <Award className="w-6 h-6 text-[#F5A623]" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-lg font-semibold text-[#F5F0E6] truncate">{state.playerName}</h3>
                  <div className="text-xs text-[#A89D8E] truncate">
                    Level {state.level} · {userEmail ? `Cloud: ${userEmail}` : `Status: ${cloudStatus}`}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 pt-2 text-xs">
                <div className="p-3 rounded bg-[#181411] border border-[#332C25]">
                  <div className="text-[#9E9283]">Floors Unlocked</div>
                  <div className="font-mono-num text-base font-bold text-[#F5F0E6]">
                    {unlockedFloors.length} / {FLOORS.length}
                  </div>
                </div>
                <div className="p-3 rounded bg-[#181411] border border-[#332C25]">
                  <div className="text-[#9E9283]">Prestige Count</div>
                  <div className="font-mono-num text-base font-bold text-[#FDBA74]">
                    {state.stats.totalPrestigeCount}
                  </div>
                </div>
                <div className="p-3 rounded bg-[#181411] border border-[#332C25]">
                  <div className="text-[#9E9283]">Lifetime Coins</div>
                  <div className="font-mono-num text-base font-bold text-[#FFE29A]">
                    {formatNumber(state.lifetimeCoins)}
                  </div>
                </div>
                <div className="p-3 rounded bg-[#181411] border border-[#332C25]">
                  <div className="text-[#9E9283]">Workers Hired</div>
                  <div className="font-mono-num text-base font-bold text-[#34D399]">
                    {Object.keys(state.workers).length} / {WORKERS.length}
                  </div>
                </div>
              </div>
            </section>

            <section className="p-5 rounded-lg border border-[#3E362E] bg-[#1C1815] space-y-3">
              <div className="flex items-center justify-between gap-2 text-[#E5DAC8]">
                <div className="flex items-center gap-2">
                  <Users className="w-5 h-5 text-[#7DD3FC]" />
                  <h3 className="text-base font-semibold">Firebase Cloud & Leaderboard</h3>
                </div>
                <span className="text-[10px] font-pixel text-[#8BF03B]">{cloudStatus}</span>
              </div>

              {userEmail ? (
                <div className="p-4 rounded bg-[#151A14] border border-[#34D399]/50 space-y-3 text-xs text-[#D5EBD8]">
                  <div className="font-semibold text-[#A3FF52]">
                    Cloud Sync Active ({userEmail})
                  </div>
                  <p>
                    Your empire save, SAT ledger, and lifetime coin score sync automatically to Firestore.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {onSyncNow && (
                      <button
                        type="button"
                        onClick={onSyncNow}
                        className="game-btn btn-lime px-4 h-9 text-xs font-pixel font-bold flex items-center gap-1.5"
                      >
                        <Cloud className="w-3.5 h-3.5" />
                        <span>SYNC NOW</span>
                      </button>
                    )}
                    {onOpenLeaderboard && (
                      <button
                        type="button"
                        onClick={onOpenLeaderboard}
                        className="game-btn btn-gold px-4 h-9 text-xs font-pixel font-bold flex items-center gap-1.5"
                      >
                        <Trophy className="w-3.5 h-3.5" />
                        <span>LEADERBOARD</span>
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded bg-[#15120F] border border-[#332C25] space-y-3 text-xs text-[#C7BCAA]">
                  <div className="font-semibold text-[#F5F0E6]">
                    Sign in with Google to Sync Across Devices
                  </div>
                  <p>
                    Connect your Google account to save progress in Firebase Firestore and appear on the live Global Leaderboard.
                  </p>
                  {onSignIn && (
                    <button
                      type="button"
                      onClick={onSignIn}
                      className="game-btn btn-sky w-full h-9 text-xs font-pixel font-bold flex items-center justify-center gap-1.5"
                    >
                      <Cloud className="w-3.5 h-3.5" />
                      <span>SIGN IN WITH GOOGLE</span>
                    </button>
                  )}
                </div>
              )}
            </section>
          </div>
        )}
      </div>

      {/* Prestige confirmation dialog */}
      {showPrestigeDialog && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Prestige Reset"
        >
          <div className="w-full max-w-md rounded-lg bg-[#231D18] border border-[#F97316]/60 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-5 h-5 text-[#FB923C]" />
              <h3 className="font-display font-bold text-2xl text-[#FFE2C2]">
                Confirm Prestige Reset
              </h3>
            </div>
            <div className="text-xs space-y-2 text-[#D5C9B8]">
              <p>
                <strong className="text-[#F87171]">Will Reset:</strong> Coins, unlocked floors (back to Floor 1), machine levels, research tree, and crypto balances.
              </p>
              <p>
                <strong className="text-[#34D399]">Will Keep:</strong> Empire Tokens (+{tokensPreview}), permanent prestige upgrades, recruited workers, Gems, HUB points, achievements, and cosmetics.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowPrestigeDialog(false)}
                className="game-btn px-4 h-9 rounded bg-[#332C25] text-[#E5DAC8] text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowPrestigeDialog(false);
                  onPrestigeConfirm();
                }}
                className="game-btn px-4 h-9 rounded bg-[#F97316] hover:bg-[#FB923C] text-[#1A0D04] text-xs font-bold"
              >
                Reset & Claim +{tokensPreview}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
