import React, { useState } from 'react';
import { CheckCircle2, PlaySquare } from 'lucide-react';
import { MISSIONS } from '../game/data';
import { getMissionProgress } from '../game/engine';
import { formatNumber } from '../game/format';
import type { GameState, MissionKind } from '../game/types';
import { CoinIcon, GemIcon, HubIcon } from './CryptoIcons';

interface MissionsViewProps {
  state: GameState;
  onClaimMission: (missionId: string) => void;
  onClaimMissionDoubledWithAd: (missionId: string) => void;
}

export const MissionsView: React.FC<MissionsViewProps> = ({
  state,
  onClaimMission,
  onClaimMissionDoubledWithAd,
}) => {
  const [filter, setFilter] = useState<MissionKind>('daily');
  const filtered = MISSIONS.filter((m) => m.kind === filter);

  const countClaimable = (kind: MissionKind) =>
    MISSIONS.filter(
      (m) =>
        m.kind === kind &&
        !state.claimedMissions.includes(m.id) &&
        getMissionProgress(state, m) >= m.target
    ).length;

  return (
    <div className="w-full h-full overflow-y-auto mine-scroll p-3 sm:p-5 pixel-stone-bg">
      <div className="max-w-5xl mx-auto space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3">
          <div>
            <h2 className="font-display font-bold text-base sm:text-xl tracking-wide text-[#F5F0E6]">
              Missions
            </h2>
            <p className="text-[11px] sm:text-xs text-[#E2D7C3] mt-1">
              Earn Coins, Gems, XP & virtual HUB points
            </p>
          </div>

          <div className="grid grid-cols-3 sm:flex items-center gap-1 p-1 bg-[#241F1B] border-2 border-[#140E08] w-full sm:w-auto">
            {(['daily', 'weekly', 'achievement'] as MissionKind[]).map((kind) => {
              const active = filter === kind;
              const ready = countClaimable(kind);
              const label =
                kind === 'daily' ? 'Daily' : kind === 'weekly' ? 'Weekly' : 'Achievements';
              const shortLabel =
                kind === 'daily' ? 'Daily' : kind === 'weekly' ? 'Weekly' : 'Goals';
              return (
                <button
                  key={kind}
                  type="button"
                  onClick={() => setFilter(kind)}
                  className={`px-1.5 sm:px-3 py-2 sm:py-1.5 text-[10px] sm:text-xs font-pixel font-bold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#FFE066] text-[#1C140A]'
                      : 'text-[#E0D4BE] hover:text-[#FFF9E6]'
                  }`}
                >
                  <span className="sm:hidden">{shortLabel}</span>
                  <span className="hidden sm:inline">{label}</span>
                  {ready > 0 ? ` (${ready})` : ''}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2.5">
          {filtered.map((m) => {
            const rawProgress = getMissionProgress(state, m);
            const progress = Math.min(m.target, rawProgress);
            const pct = Math.min(100, Math.round((progress / Math.max(1, m.target)) * 100));
            const claimed = state.claimedMissions.includes(m.id);
            const complete = rawProgress >= m.target;

            return (
              <div
                key={m.id}
                className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  claimed
                    ? 'pixel-panel-dark opacity-70'
                    : complete
                    ? 'pixel-panel-green'
                    : 'pixel-panel'
                }`}
              >
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-[#F5F0E6]">{m.title}</h3>
                    {claimed && <CheckCircle2 className="w-4 h-4 text-[#34D399]" />}
                  </div>
                  <p className="text-xs text-[#A89D8E]">{m.description}</p>

                  {/* Progress bar */}
                  <div className="flex items-center gap-2.5 pt-0.5">
                    <div className="flex-1 h-2 bg-[#14110F] rounded-sm overflow-hidden">
                      <div
                        className={`h-full ${complete ? 'bg-[#34D399]' : 'bg-[#F5A623]'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="font-mono-num text-[11px] text-[#C8BCAE] shrink-0">
                      {formatNumber(progress)} / {formatNumber(m.target)}
                    </span>
                  </div>

                  {/* Unboxed reward line */}
                  <div className="flex flex-wrap items-center gap-3 text-xs pt-0.5">
                    {m.rewardCoins > 0 && (
                      <span className="flex items-center gap-1 font-mono-num text-[#FFE29A]">
                        <CoinIcon className="w-3.5 h-3.5" />
                        +{formatNumber(m.rewardCoins)}
                      </span>
                    )}
                    {m.rewardGems > 0 && (
                      <span className="flex items-center gap-1 font-mono-num text-[#7DD3FC]">
                        <GemIcon className="w-3.5 h-3.5" />
                        +{m.rewardGems}
                      </span>
                    )}
                    {m.rewardHub > 0 && (
                      <span className="flex items-center gap-1 font-mono-num text-[#6EE7B7]">
                        <HubIcon className="w-3.5 h-3.5" />
                        +{m.rewardHub} HUB
                      </span>
                    )}
                    <span className="text-[#9E9283]">+{m.rewardXp} XP</span>
                  </div>
                </div>

                {/* Action buttons */}
                <div className="flex items-center gap-2 shrink-0">
                  {claimed ? (
                    <span className="text-xs font-semibold text-[#34D399] px-3">Claimed</span>
                  ) : complete ? (
                    <>
                      <button
                        type="button"
                        data-testid={`claim-mission-${m.id}`}
                        onClick={() => onClaimMission(m.id)}
                        className="game-btn px-4 h-9 rounded bg-[#34D399] hover:bg-[#4ADE80] text-[#062C1E] text-xs font-bold whitespace-nowrap"
                      >
                        Claim
                      </button>
                      <button
                        type="button"
                        onClick={() => onClaimMissionDoubledWithAd(m.id)}
                        className="game-btn px-3 h-9 rounded bg-[#2B3748] hover:bg-[#38475C] border border-[#38BDF8]/50 text-[#BAE6FD] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                        title="Watch rewarded video to claim 2x rewards"
                      >
                        <PlaySquare className="w-3.5 h-3.5" />
                        <span>2x Ad</span>
                      </button>
                    </>
                  ) : (
                    <span className="text-xs font-mono-num text-[#9E9283] px-2">{pct}%</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
