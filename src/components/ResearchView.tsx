import React, { useMemo, useState } from 'react';
import { Check, Clock, Cpu, GitBranch, Lock, Sparkles, Zap } from 'lucide-react';
import { RESEARCH_CATEGORY_LABELS, RESEARCH_NODES } from '../game/data';
import { canStartResearch, getLabSummary, getTotalProductionPerSec } from '../game/engine';
import { formatDuration, formatNumber, formatRate } from '../game/format';
import { t } from '../game/i18n';
import type { GameState, ResearchDef } from '../game/types';
import { CoinIcon, GemIcon } from './CryptoIcons';

interface ResearchViewProps {
  state: GameState;
  nowMs: number;
  onStartResearch: (researchId: string) => void;
  onInstantFinish: () => void;
}

const TREE_COLS = 3;
const TREE_ROWS = 6;

function nodeCenterPct(node: ResearchDef): { x: number; y: number } {
  const x = ((node.treePos.col + 0.5) / TREE_COLS) * 100;
  const y = ((node.treePos.row + 0.5) / TREE_ROWS) * 100;
  return { x, y };
}

function getShortBonusLabel(node: ResearchDef): string {
  const pct = Math.round(node.bonusValue * 100);
  switch (node.bonusType) {
    case 'all_production':
      return `+${pct}% ALL CPS`;
    case 'gpu_boost':
      return `+${pct}% GPU CPS`;
    case 'asic_boost':
      return `+${pct}% ASIC CPS`;
    case 'quantum_boost':
      return `+${pct}% QUANTUM`;
    case 'tap_power':
      return `+${pct}% TAP`;
    case 'crypto_rate':
      return `+${pct}% CRYPTO`;
    case 'worker_boost':
      return `+${pct}% CREW`;
    case 'offline_rate':
      return `+${pct}% OFFLINE`;
    case 'offline_cap_hours':
      return `+${node.bonusValue}h OFFLINE`;
    case 'research_speed':
      return `+${pct}% LAB SPD`;
    case 'energy_discount':
      return `-${pct}% COST`;
    default:
      return `+${pct}% BOOST`;
  }
}

export const ResearchView: React.FC<ResearchViewProps> = ({
  state,
  nowMs,
  onStartResearch,
  onInstantFinish,
}) => {
  const lang = state.settings.language;
  const defaultSelected =
    state.activeResearch?.id ||
    RESEARCH_NODES.find((n) => canStartResearch(state, n.id))?.id ||
    RESEARCH_NODES[0].id;
  const [selectedId, setSelectedId] = useState<string>(defaultSelected);

  const labSummary = getLabSummary(state);
  const currentCps = getTotalProductionPerSec(state, nowMs);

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

  const selectedNode = useMemo(
    () => RESEARCH_NODES.find((n) => n.id === selectedId) || RESEARCH_NODES[0],
    [selectedId]
  );

  // Live BEFORE -> AFTER preview for selected node!
  const previewCpsAfter = useMemo(() => {
    if (state.completedResearch.includes(selectedNode.id)) return currentCps;
    const simulated: GameState = {
      ...state,
      completedResearch: [...state.completedResearch, selectedNode.id],
    };
    return getTotalProductionPerSec(simulated, nowMs);
  }, [state, selectedNode.id, currentCps, nowMs]);

  const edges = useMemo(() => {
    const list: Array<{
      id: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      parentDone: boolean;
      childDone: boolean;
      childActive: boolean;
    }> = [];
    for (const child of RESEARCH_NODES) {
      const cPos = nodeCenterPct(child);
      for (const pId of child.prerequisites) {
        const parent = RESEARCH_NODES.find((n) => n.id === pId);
        if (!parent) continue;
        const pPos = nodeCenterPct(parent);
        list.push({
          id: `${parent.id}->${child.id}`,
          x1: pPos.x,
          y1: pPos.y,
          x2: cPos.x,
          y2: cPos.y,
          parentDone: state.completedResearch.includes(parent.id),
          childDone: state.completedResearch.includes(child.id),
          childActive: state.activeResearch?.id === child.id,
        });
      }
    }
    return list;
  }, [state.completedResearch, state.activeResearch]);

  const selCompleted = state.completedResearch.includes(selectedNode.id);
  const selActive = state.activeResearch?.id === selectedNode.id;
  const selPrereqsMet = selectedNode.prerequisites.every((p) =>
    state.completedResearch.includes(p)
  );
  const selStartable = canStartResearch(state, selectedNode.id);
  const selShortBonus = getShortBonusLabel(selectedNode);

  return (
    <div className="w-full h-full overflow-y-auto mine-scroll p-3 sm:p-5 pixel-stone-bg">
      <div className="max-w-6xl mx-auto space-y-4 pb-4">
        {/* Crystal-clear Top Lab Purpose & LIVE Active Bonus Bar */}
        <div className="pixel-panel-blue p-3.5 sm:p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <GitBranch className="w-5 h-5 text-[#7DD3FC] shrink-0 mt-0.5" />
              <div>
                <h2 className="font-display font-bold text-sm sm:text-lg text-[#FFF9E6]">
                  {t(lang, 'research_lab')} ({state.completedResearch.length}/{RESEARCH_NODES.length})
                </h2>
                <p className="text-xs text-[#CBE9FF] mt-0.5 leading-snug">
                  {t(lang, 'lab_explain')}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
            <div className="px-2.5 py-1.5 bg-[#0D1A26] border border-[#2B4E6E] flex items-center justify-between">
              <span className="text-[9px] font-pixel text-[#9EC7E8]">COINS/s</span>
              <span className="font-mono-num text-base font-bold text-[#8BF03B]">
                +{labSummary.allProductionPct}%
              </span>
            </div>
            <div className="px-2.5 py-1.5 bg-[#0D1A26] border border-[#2B4E6E] flex items-center justify-between">
              <span className="text-[9px] font-pixel text-[#9EC7E8]">TAP PWR</span>
              <span className="font-mono-num text-base font-bold text-[#FFE066]">
                +{labSummary.tapPowerPct}%
              </span>
            </div>
            <div className="px-2.5 py-1.5 bg-[#0D1A26] border border-[#2B4E6E] flex items-center justify-between">
              <span className="text-[9px] font-pixel text-[#9EC7E8]">CRYPTO</span>
              <span className="font-mono-num text-base font-bold text-[#7DD3FC]">
                +{labSummary.cryptoRatePct}%
              </span>
            </div>
            <div className="px-2.5 py-1.5 bg-[#0D1A26] border border-[#2B4E6E] flex items-center justify-between">
              <span className="text-[9px] font-pixel text-[#9EC7E8]">OFFLINE</span>
              <span className="font-mono-num text-base font-bold text-[#FDBA74]">
                +{labSummary.offlineCapBonusHours}h / +{labSummary.offlineRatePct}%
              </span>
            </div>
          </div>
        </div>

        {/* Active research live bar */}
        {activeDef && (
          <div className="p-3.5 pixel-panel-gold flex flex-wrap items-center justify-between gap-4">
            <div className="flex-1 min-w-[200px]">
              <div className="flex items-center justify-between text-xs sm:text-sm font-semibold text-[#FFF9E6]">
                <span>
                  Researching: {activeDef.name}{' '}
                  <span className="text-[#8BF03B]">({getShortBonusLabel(activeDef)})</span>
                </span>
                <span className="font-mono-num text-sm text-[#FFE066]">
                  {formatDuration(activeRemainingSec)} left
                </span>
              </div>
              <div className="mt-2 h-2.5 w-full bg-[#140D07] border border-[#8A6424] overflow-hidden">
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
              className="game-btn btn-sky px-4 h-9 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Finish Now</span>
              <GemIcon className="w-3.5 h-3.5" />
              <span className="font-mono-num">{activeDef.costGemsInstant}</span>
            </button>
          </div>
        )}

        {/* Layout: Real Connected Tech Tree + Selected Node Inspector */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-4 items-start">
          {/* Interactive Branching Skill Tree */}
          <div className="pixel-panel-dark p-3 sm:p-4 overflow-x-auto mine-scroll">
            <div className="text-[10px] font-pixel text-[#FFE29A] mb-2 flex items-center justify-between gap-2">
              <span>TAP A NODE TO SEE BEFORE → AFTER</span>
              <span className="flex items-center gap-2 shrink-0 text-[9px]">
                <span className="text-[#34D399]">■ Done</span>
                <span className="text-[#FFE066]">■ Ready</span>
                <span className="text-[#9E9283]">■ Locked</span>
              </span>
            </div>

            <div className="relative min-w-[520px] h-[680px] sm:h-[710px]">
              {/* SVG Edge Connectors */}
              <svg
                className="pointer-events-none absolute inset-0 w-full h-full"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                {edges.map((e) => {
                  const midY = (e.y1 + e.y2) / 2;
                  const stroke =
                    e.parentDone && e.childDone
                      ? '#34D399'
                      : e.parentDone || e.childActive
                      ? '#FFE066'
                      : '#585046';
                  const dash = e.parentDone ? undefined : '1.4 1.2';
                  return (
                    <path
                      key={e.id}
                      d={`M ${e.x1} ${e.y1} L ${e.x1} ${midY} L ${e.x2} ${midY} L ${e.x2} ${e.y2}`}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={e.parentDone ? 0.75 : 0.45}
                      strokeDasharray={dash}
                    />
                  );
                })}
              </svg>

              {/* Positioned Tree Nodes */}
              {RESEARCH_NODES.map((node) => {
                const completed = state.completedResearch.includes(node.id);
                const isActive = state.activeResearch?.id === node.id;
                const prereqsMet = node.prerequisites.every((p) =>
                  state.completedResearch.includes(p)
                );
                const startable = canStartResearch(state, node.id);
                const isSelected = selectedId === node.id;
                const pos = nodeCenterPct(node);
                const shortBonus = getShortBonusLabel(node);

                return (
                  <div
                    key={node.id}
                    style={{
                      left: `${pos.x}%`,
                      top: `${pos.y}%`,
                    }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 w-[31%] max-w-[180px]"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(node.id)}
                      className={`w-full text-left p-2 transition-transform ${
                        isSelected ? 'scale-[1.03] ring-2 ring-[#FFE066]' : ''
                      } ${
                        completed
                          ? 'pixel-panel-green'
                          : isActive
                          ? 'pixel-panel-blue'
                          : prereqsMet
                          ? 'pixel-panel-gold'
                          : 'pixel-panel-dark opacity-70'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <span className="text-[10px] font-pixel font-bold text-[#FFF9E6] leading-tight line-clamp-1">
                          {node.name}
                        </span>
                        {completed ? (
                          <Check className="w-3.5 h-3.5 text-[#34D399] shrink-0" />
                        ) : !prereqsMet ? (
                          <Lock className="w-3 h-3 text-[#9E9283] shrink-0" />
                        ) : null}
                      </div>

                      {/* BOLD VISIBLE BONUS PILL RIGHT ON EVERY NODE */}
                      <div className="mt-1 px-1.5 py-0.5 bg-black/45 border border-white/15 text-[9px] font-mono-num font-bold text-[#8BF03B] text-center truncate">
                        {shortBonus}
                      </div>

                      <div className="mt-1 flex items-center justify-between text-[9px] font-mono-num">
                        {completed ? (
                          <span className="text-[#8BF03B] font-pixel">ACTIVE</span>
                        ) : isActive ? (
                          <span className="text-[#7DD3FC] font-pixel">RUNNING...</span>
                        ) : (
                          <>
                            <span className="flex items-center gap-0.5 text-[#FFE899]">
                              <CoinIcon className="w-3 h-3" />
                              {formatNumber(node.costCoins)}
                            </span>
                            <span className={startable ? 'text-[#8BF03B]' : 'text-[#A89D8E]'}>
                              {formatDuration(node.durationSec)}
                            </span>
                          </>
                        )}
                      </div>
                    </button>

                    {!completed && !isActive && (
                      <button
                        type="button"
                        data-testid={`research-start-${node.id}`}
                        disabled={!startable}
                        onClick={() => {
                          setSelectedId(node.id);
                          onStartResearch(node.id);
                        }}
                        className={`game-btn w-full mt-1 h-6 text-[9px] font-pixel font-bold flex items-center justify-center gap-1 ${
                          startable
                            ? 'btn-lime animate-pulse'
                            : 'bg-[#2C251F] text-[#8E8272] border-[#1A140F]'
                        }`}
                      >
                        <span>
                          {startable ? 'BUY BOOST' : prereqsMet ? 'NEED COINS' : 'LOCKED'}
                        </span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Sticky Selected Technology Inspector with LIVE BEFORE -> AFTER */}
          <aside className="pixel-panel p-4 space-y-3.5 lg:sticky lg:top-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 bg-[#1A222D] border-2 border-[#0E131A] flex items-center justify-center shrink-0">
                  <Cpu className="w-5 h-5 text-[#7DD3FC]" />
                </div>
                <div>
                  <div className="text-[10px] font-pixel text-[#FFE29A]">
                    TIER {selectedNode.tier} · {RESEARCH_CATEGORY_LABELS[selectedNode.category]}
                  </div>
                  <h3 className="text-sm sm:text-base font-pixel font-bold text-[#FFF9E6]">
                    {selectedNode.name}
                  </h3>
                </div>
              </div>
              {selCompleted && <Check className="w-5 h-5 text-[#34D399] shrink-0" />}
            </div>

            {/* Huge Impact Callout */}
            <div className="p-3 bg-[#10261A] border-2 border-[#34D399] space-y-1">
              <div className="text-[9px] font-pixel text-[#A7F3D0] flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                <span>{t(lang, 'lab_effect_preview')}</span>
              </div>
              <div className="font-mono-num text-xl font-bold text-[#8BF03B]">
                {selShortBonus}
              </div>
              {previewCpsAfter > currentCps && !selCompleted && (
                <div className="text-xs font-mono-num text-[#FFF9E6]">
                  Mine Output: {formatRate(currentCps)} →{' '}
                  <span className="text-[#FFE066] font-bold">{formatRate(previewCpsAfter)}</span>
                </div>
              )}
              <p className="text-xs text-[#D7FBE2] pt-0.5 leading-snug">
                {selectedNode.description}
              </p>
            </div>

            {/* Prerequisites chain */}
            <div className="space-y-1">
              <div className="text-[10px] font-pixel text-[#B4A796] uppercase">Prerequisites</div>
              {selectedNode.prerequisites.length === 0 ? (
                <div className="text-xs text-[#8BF03B]">Starter Node — Available immediately</div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {selectedNode.prerequisites.map((pId) => {
                    const p = RESEARCH_NODES.find((r) => r.id === pId);
                    const pDone = state.completedResearch.includes(pId);
                    return (
                      <button
                        key={pId}
                        type="button"
                        onClick={() => setSelectedId(pId)}
                        className={`px-2 py-1 text-[10px] font-pixel border ${
                          pDone
                            ? 'bg-[#1D4722] border-[#34D399] text-[#D7FFBF]'
                            : 'bg-[#2B2018] border-[#6B5028] text-[#FFE29A]'
                        }`}
                      >
                        {pDone ? '✓ ' : '🔒 '}
                        {p?.name || pId}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Cost & Duration Metadata */}
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="p-2 bg-[#1A212B] border border-[#0E131A]">
                <div className="text-[9px] text-[#9E9283]">Cost</div>
                <div className="font-mono-num text-sm font-bold text-[#FFE899] flex items-center gap-1 mt-0.5">
                  <CoinIcon className="w-3.5 h-3.5" />
                  {formatNumber(selectedNode.costCoins)}
                </div>
              </div>
              <div className="p-2 bg-[#1A212B] border border-[#0E131A]">
                <div className="text-[9px] text-[#9E9283]">Time</div>
                <div className="font-mono-num text-sm font-bold text-[#E2D7C3] flex items-center gap-1 mt-0.5">
                  <Clock className="w-3.5 h-3.5" />
                  {formatDuration(selectedNode.durationSec)}
                </div>
              </div>
              <div className="p-2 bg-[#1A212B] border border-[#0E131A]">
                <div className="text-[9px] text-[#9E9283]">Skip Cost</div>
                <div className="font-mono-num text-sm font-bold text-[#7DD3FC] flex items-center gap-1 mt-0.5">
                  <GemIcon className="w-3.5 h-3.5" />
                  {selectedNode.costGemsInstant}
                </div>
              </div>
            </div>

            {/* Action button */}
            {selCompleted ? (
              <div className="p-2.5 bg-[#1D4722] border border-[#34D399] text-center text-xs font-pixel font-bold text-[#D7FFBF]">
                ✓ RESEARCH COMPLETED & ACTIVE
              </div>
            ) : selActive ? (
              <button
                type="button"
                disabled={state.gems < selectedNode.costGemsInstant}
                onClick={onInstantFinish}
                className="game-btn btn-sky w-full h-10 text-xs font-pixel font-bold flex items-center justify-center gap-1.5"
              >
                <Zap className="w-4 h-4" />
                <span>INSTANT FINISH ({selectedNode.costGemsInstant} GEMS)</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={!selStartable}
                onClick={() => onStartResearch(selectedNode.id)}
                className={`game-btn w-full h-10 text-xs font-pixel font-bold flex items-center justify-center gap-2 ${
                  selStartable ? 'btn-lime' : 'bg-[#302923] text-[#9E9283]'
                }`}
              >
                <span>
                  {!selPrereqsMet
                    ? 'UNLOCK PREREQUISITE FIRST'
                    : state.activeResearch
                    ? 'LAB BUSY'
                    : state.coins < selectedNode.costCoins
                    ? `NEED ${formatNumber(selectedNode.costCoins)} COINS`
                    : `START RESEARCH (${formatNumber(selectedNode.costCoins)})`}
                </span>
              </button>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
};
