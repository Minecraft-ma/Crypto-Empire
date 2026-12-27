import React from 'react';
import { Check, Clock, Lock, Zap } from 'lucide-react';
import { RESEARCH_CATEGORY_LABELS, RESEARCH_NODES } from '../game/data';
import { canStartResearch } from '../game/engine';
import { formatDuration, formatNumber } from '../game/format';
import type { GameState } from '../game/types';
import { CoinIcon, GemIcon } from './CryptoIcons';

interface ResearchViewProps {
  state: GameState;
  nowMs: number;
  onStartResearch: (researchId: string) => void;
  onInstantFinish: () => void;
}

export const ResearchView: React.FC<ResearchViewProps> = ({
  state,
  nowMs,
  onStartResearch,
  onInstantFinish,
}) => {
  const tiers: (1 | 2 | 3)[] = [1, 2, 3];

  const activeDef = state.activeResearch
    ? RESEARCH_NODES.find((r) => r.id === state.activeResearch?.id)
    : undefined;
  const activePct = state.activeResearch
    ? Math.min(
        100,
        Math.max(
          0,
          ((nowMs - state.activeResearch.startedAt) /
            Math.max(1, state.activeResearch.endsAt - state.activeResearch.startedAt)) *
            100
        )
      )
    : 0;
  const activeRemainingSec = state.activeResearch
    ? Math.max(0, (state.activeResearch.endsAt - nowMs) / 1000)
    : 0;

  return (
    <div className="w-full h-full overflow-y-auto mine-scroll p-3 sm:p-5 pixel-stone-bg">
      <div className="max-w-6xl mx-auto space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display font-bold text-base sm:text-xl tracking-wide text-[#F5F0E6]">
              Research Lab
            </h2>
            <p className="text-[11px] sm:text-xs text-[#E2D7C3] mt-1">
              {state.completedResearch.length} / {RESEARCH_NODES.length} completed · Kept until Prestige
            </p>
          </div>
        </div>

        {/* Active research live bar */}
        {activeDef && (
          <div className="p-4 rounded-lg border border-[#38BDF8]/50 bg-[#1B252E] flex flex-wrap items-center justify-between gap-4">
            <div className="flex-1 min-w-[220px]">
              <div className="flex items-center justify-between text-sm font-semibold text-[#E0F2FE]">
                <span>Researching: {activeDef.name}</span>
                <span className="font-mono-num text-xs text-[#7DD3FC]">
                  {formatDuration(activeRemainingSec)} left
                </span>
              </div>
              <div className="mt-2 h-2 w-full bg-[#111920] rounded-sm overflow-hidden">
                <div
                  className="h-full bg-[#38BDF8] transition-[width] duration-200"
                  style={{ width: `${activePct}%` }}
                />
              </div>
            </div>
            <button
              type="button"
              disabled={state.gems < activeDef.costGemsInstant}
              onClick={onInstantFinish}
              className="game-btn px-4 h-9 rounded bg-[#38BDF8] hover:bg-[#7DD3FC] text-[#082538] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Finish Now</span>
              <GemIcon className="w-3.5 h-3.5" />
              <span className="font-mono-num">{activeDef.costGemsInstant}</span>
            </button>
          </div>
        )}

        {/* Tier columns */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {tiers.map((tier) => {
            const nodes = RESEARCH_NODES.filter((n) => n.tier === tier);
            return (
              <div key={tier} className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#B4A796] pb-1 border-b border-[#342D26]">
                  Tier {tier} · {tier === 1 ? 'Foundations' : tier === 2 ? 'Optimization' : 'Advanced'}
                </h3>

                {nodes.map((node) => {
                  const completed = state.completedResearch.includes(node.id);
                  const isActive = state.activeResearch?.id === node.id;
                  const prereqsMet = node.prerequisites.every((p) =>
                    state.completedResearch.includes(p)
                  );
                  const startable = canStartResearch(state, node.id);

                  return (
                    <div
                      key={node.id}
                      className={`p-3.5 flex flex-col gap-2.5 ${
                        completed
                          ? 'pixel-panel-green'
                          : isActive
                          ? 'pixel-panel-blue'
                          : prereqsMet
                          ? 'pixel-panel'
                          : 'pixel-panel-dark opacity-70'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-sm font-semibold text-[#F5F0E6]">{node.name}</span>
                          {completed && <Check className="w-4 h-4 text-[#34D399] shrink-0" />}
                          {!prereqsMet && !completed && <Lock className="w-3.5 h-3.5 text-[#9E9283] shrink-0" />}
                        </div>
                        <div className="text-[11px] text-[#9E9283]">
                          {RESEARCH_CATEGORY_LABELS[node.category]}
                        </div>
                      </div>

                      <p className="text-xs text-[#D1C7B8] leading-snug">{node.description}</p>

                      {!completed && !isActive && (
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <span className="flex items-center gap-1 text-[11px] text-[#9E9283] font-mono-num">
                            <Clock className="w-3 h-3" />
                            {formatDuration(node.durationSec)}
                          </span>

                          <button
                            type="button"
                            data-testid={`research-start-${node.id}`}
                            disabled={!startable}
                            onClick={() => onStartResearch(node.id)}
                            className={`game-btn px-3 h-8 rounded text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
                              startable
                                ? 'bg-[#F5A623] hover:bg-[#FFB83D] text-[#1C140A]'
                                : 'bg-[#302923] text-[#9E9283] border border-[#3E362E]'
                            }`}
                          >
                            <span>Research</span>
                            <CoinIcon className="w-3.5 h-3.5" />
                            <span className="font-mono-num">{formatNumber(node.costCoins)}</span>
                          </button>
                        </div>
                      )}

                      {completed && (
                        <div className="text-xs font-semibold text-[#34D399]">Researched</div>
                      )}
                      {isActive && (
                        <div className="text-xs font-semibold text-[#7DD3FC]">
                          In progress ({formatDuration(activeRemainingSec)})
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
