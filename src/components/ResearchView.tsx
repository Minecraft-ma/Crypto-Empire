import React, { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Cpu,
  FlaskConical,
  GitBranch,
  Lock,
  Sparkles,
  Zap,
} from 'lucide-react';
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

type BranchKey =
  | 'all'
  | 'core'
  | 'mine'
  | 'asic'
  | 'gpu'
  | 'power'
  | 'tap'
  | 'lab'
  | 'crew'
  | 'offline'
  | 'quantum';

const CORE_NODE_IDS = [
  'r_pickaxe_sync',
  'r_gpu_undervolt',
  'r_power_bus',
  'r_auto_conveyor',
  'r_shift_protocols',
  'r_backup_batteries',
  'r_crypto_routing',
  'r_asic_airflow',
  'r_sleep_mining',
  'r_lab_automation',
  'r_cryo_quantum',
  'r_empire_grid',
];

const BRANCH_CHAINS: Record<
  Exclude<BranchKey, 'all' | 'core'>,
  {
    label: string;
    parentHintId: string;
    parentHintLabel: string;
    accent: string;
    ids: string[];
  }
> = {
  mine: {
    label: 'Drills & Core',
    parentHintId: 'r_pickaxe_sync',
    parentHintLabel: 'Shaft Telemetry',
    accent: '#F59E0B',
    ids: [
      'r_m_drill_1',
      'r_m_drill_2',
      'r_m_drill_3',
      'r_m_drill_4',
      'r_m_drill_5',
      'r_m_drill_6',
      'r_m_drill_7',
      'r_m_drill_8',
    ],
  },
  asic: {
    label: 'ASIC Blades',
    parentHintId: 'r_m_drill_2',
    parentHintLabel: 'Seismic Sensors',
    accent: '#FB923C',
    ids: [
      'r_a_chip_1',
      'r_a_rack_2',
      'r_a_imm_3',
      'r_a_fab_4',
      'r_a_bus_5',
      'r_a_core_6',
    ],
  },
  gpu: {
    label: 'GPU Cooling',
    parentHintId: 'r_gpu_undervolt',
    parentHintLabel: 'GPU Undervolting',
    accent: '#38BDF8',
    ids: [
      'r_g_fan_1',
      'r_g_paste_2',
      'r_g_bios_3',
      'r_g_water_4',
      'r_g_vapor_5',
      'r_g_imm_6',
    ],
  },
  power: {
    label: 'Power Grid',
    parentHintId: 'r_power_bus',
    parentHintLabel: 'Copper Busbars',
    accent: '#A3E635',
    ids: [
      'r_e_wire_1',
      'r_e_solar_2',
      'r_e_sub_3',
      'r_e_wind_4',
      'r_e_nuc_5',
      'r_e_zero_6',
    ],
  },
  tap: {
    label: 'Tap Gear',
    parentHintId: 'r_pickaxe_sync',
    parentHintLabel: 'Shaft Telemetry',
    accent: '#FACC15',
    ids: ['r_t_pick_1', 'r_t_servo_2', 'r_t_laser_3', 'r_t_drone_4'],
  },
  lab: {
    label: 'Lab Speed',
    parentHintId: 'r_auto_conveyor',
    parentHintLabel: 'Auto-Belt Sorters',
    accent: '#60A5FA',
    ids: ['r_l_fast_1', 'r_l_fast_2', 'r_l_fast_3', 'r_l_fast_4'],
  },
  crew: {
    label: 'Crew Ops',
    parentHintId: 'r_shift_protocols',
    parentHintLabel: 'Shift Playbooks',
    accent: '#F472B6',
    ids: [
      'r_w_boots_1',
      'r_w_radio_2',
      'r_w_cafe_3',
      'r_w_acad_4',
      'r_w_exec_5',
      'r_w_syn_6',
    ],
  },
  offline: {
    label: 'Offline Vaults',
    parentHintId: 'r_backup_batteries',
    parentHintLabel: 'Reserve Banks',
    accent: '#C084FC',
    ids: ['r_o_cap_1', 'r_o_cap_2', 'r_o_cap_3', 'r_o_rate_4', 'r_o_rate_5'],
  },
  quantum: {
    label: 'Quantum Core',
    parentHintId: 'r_cryo_quantum',
    parentHintLabel: 'Cryo Stabilization',
    accent: '#2DD4BF',
    ids: [
      'r_q_cryo_1',
      'r_q_opt_2',
      'r_q_coil_3',
      'r_q_lat_4',
      'r_q_dys_5',
    ],
  },
};

const BRANCH_CHIPS: Array<{ id: BranchKey; label: string; count: number }> = [
  { id: 'all', label: 'All', count: RESEARCH_NODES.length },
  { id: 'core', label: 'Core', count: CORE_NODE_IDS.length },
  { id: 'mine', label: 'Mine', count: BRANCH_CHAINS.mine.ids.length },
  { id: 'asic', label: 'ASIC', count: BRANCH_CHAINS.asic.ids.length },
  { id: 'gpu', label: 'GPU', count: BRANCH_CHAINS.gpu.ids.length },
  { id: 'power', label: 'Power', count: BRANCH_CHAINS.power.ids.length },
  { id: 'tap', label: 'Tap', count: BRANCH_CHAINS.tap.ids.length },
  { id: 'lab', label: 'Lab', count: BRANCH_CHAINS.lab.ids.length },
  { id: 'crew', label: 'Crew', count: BRANCH_CHAINS.crew.ids.length },
  { id: 'offline', label: 'Offline', count: BRANCH_CHAINS.offline.ids.length },
  { id: 'quantum', label: 'Quantum', count: BRANCH_CHAINS.quantum.ids.length },
];

function getShortBonusLabel(node: ResearchDef): string {
  const pct = Math.round(node.bonusValue * 100);
  switch (node.bonusType) {
    case 'all_production':
      return `+${pct}% CPS`;
    case 'gpu_boost':
      return `+${pct}% GPU`;
    case 'asic_boost':
      return `+${pct}% ASIC`;
    case 'quantum_boost':
      return `+${pct}% QNT`;
    case 'tap_power':
      return `+${pct}% TAP`;
    case 'crypto_rate':
      return `+${pct}% CRPT`;
    case 'worker_boost':
      return `+${pct}% CREW`;
    case 'offline_rate':
      return `+${pct}% OFF`;
    case 'offline_cap_hours':
      return `+${node.bonusValue}h OFF`;
    case 'research_speed':
      return `+${pct}% SPD`;
    case 'energy_discount':
      return `-${pct}% COST`;
    default:
      return `+${pct}%`;
  }
}

const CORE_COLS = 3;
const CORE_ROWS = 6;

function coreNodeCenterPct(node: ResearchDef): { x: number; y: number } {
  const x = ((node.treePos.col + 0.5) / CORE_COLS) * 100;
  const y = ((node.treePos.row + 0.5) / CORE_ROWS) * 100;
  return { x, y };
}

interface TreeNodeCardProps {
  node: ResearchDef;
  completed: boolean;
  isActive: boolean;
  prereqsMet: boolean;
  startable: boolean;
  isSelected: boolean;
  activeRemainingSec: number;
  compact?: boolean;
  onSelect: (id: string) => void;
}

const TreeNodeCard: React.FC<TreeNodeCardProps> = ({
  node,
  completed,
  isActive,
  prereqsMet,
  startable,
  isSelected,
  activeRemainingSec,
  compact = false,
  onSelect,
}) => {
  const shortBonus = getShortBonusLabel(node);
  return (
    <button
      type="button"
      id={`tech-node-${node.id}`}
      onClick={() => onSelect(node.id)}
      className={`w-full text-left rounded-xl border-2 flex flex-col justify-between transition-all min-w-0 ${
        compact ? 'p-1.5 sm:p-2 gap-1' : 'p-2 sm:p-2.5 gap-1.5'
      } ${
        isSelected
          ? 'ring-2 ring-[#FFE066] shadow-[0_0_12px_rgba(255,224,102,0.5)] scale-[1.02] z-10'
          : ''
      } ${
        completed
          ? 'bg-[#12301C] border-[#34D399]'
          : isActive
          ? 'bg-[#0F2C44] border-[#38BDF8] shadow-[0_0_12px_rgba(56,189,248,0.45)]'
          : startable
          ? 'bg-[#33240E] border-[#F59E0B] hover:brightness-110'
          : prereqsMet
          ? 'bg-[#201B16] border-[#66543D] hover:border-[#C98A1C]'
          : 'bg-[#161310] border-[#332B23] opacity-70'
      }`}
    >
      <div className="flex items-start justify-between gap-1">
        <span
          className={`font-sans font-bold text-[#FFF9E6] leading-tight line-clamp-2 ${
            compact ? 'text-[9.5px] sm:text-[10.5px]' : 'text-[10.5px] sm:text-[11.5px]'
          }`}
        >
          {node.name}
        </span>
        {completed ? (
          <Check className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#34D399] shrink-0" />
        ) : isActive ? (
          <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#38BDF8] shrink-0 animate-pulse" />
        ) : !prereqsMet ? (
          <Lock className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#9E9283] shrink-0 mt-0.5" />
        ) : null}
      </div>

      <span
        className={`self-start px-1.5 py-0.5 rounded bg-black/45 font-mono-num font-bold text-[#8BF03B] leading-none truncate max-w-full ${
          compact ? 'text-[9.5px] sm:text-[10.5px]' : 'text-[10.5px] sm:text-[11px]'
        }`}
      >
        {shortBonus}
      </span>

      <div
        className={`flex items-center justify-between gap-1 font-mono-num pt-0.5 border-t border-white/10 leading-none ${
          compact ? 'text-[9.5px] sm:text-[10.5px]' : 'text-[10.5px] sm:text-[11px]'
        }`}
      >
        {completed ? (
          <span className="text-[#8BF03B] font-sans font-bold text-[9.5px]">Done</span>
        ) : isActive ? (
          <span className="text-[#7DD3FC] font-sans font-bold text-[9.5px]">
            {formatDuration(activeRemainingSec)}
          </span>
        ) : (
          <>
            <span className="flex items-center gap-0.5 text-[#FFE899] truncate">
              <CoinIcon className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
              {formatNumber(node.costCoins)}
            </span>
            <span className="text-[#9BD5F7] shrink-0">{formatDuration(node.durationSec)}</span>
          </>
        )}
      </div>
    </button>
  );
};

interface BranchSpineProps {
  branchKey: Exclude<BranchKey, 'all' | 'core'>;
  state: GameState;
  nodeMap: Map<string, ResearchDef>;
  selectedId: string;
  activeRemainingSec: number;
  onSelect: (id: string) => void;
}

const BranchSpine: React.FC<BranchSpineProps> = ({
  branchKey,
  state,
  nodeMap,
  selectedId,
  activeRemainingSec,
  onSelect,
}) => {
  const cfg = BRANCH_CHAINS[branchKey];
  const nodes = cfg.ids
    .map((id) => nodeMap.get(id))
    .filter((n): n is ResearchDef => Boolean(n));
  const doneCount = nodes.filter((n) => state.completedResearch.includes(n.id)).length;
  const parentDone = state.completedResearch.includes(cfg.parentHintId);

  return (
    <div className="rounded-2xl bg-[#141A22]/92 border-2 border-[#0B1016] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)] p-2.5 sm:p-3 flex flex-col gap-0 min-w-0">
      {/* Branch Header */}
      <div className="flex items-center justify-between gap-1.5 mb-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: cfg.accent }}
            />
            <span className="font-sans font-extrabold text-xs text-[#FFF9E6] truncate">
              {cfg.label}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onSelect(cfg.parentHintId)}
            className="text-[10px] font-sans text-[#9AB5CC] hover:text-[#FFE066] truncate block text-left"
          >
            {parentDone ? '✓ ' : '↳ '}From {cfg.parentHintLabel}
          </button>
        </div>
        <span className="px-1.5 py-0.5 rounded-lg bg-black/40 border border-white/10 font-mono-num text-[10px] font-bold text-[#FFE066] shrink-0">
          {doneCount}/{nodes.length}
        </span>
      </div>

      {/* Connected Vertical Tech-Tree Spine */}
      <div className="flex flex-col items-center">
        {nodes.map((node, i) => {
          const completed = state.completedResearch.includes(node.id);
          const isActive = state.activeResearch?.id === node.id;
          const prereqsMet = node.prerequisites.every((p) =>
            state.completedResearch.includes(p)
          );
          const startable = canStartResearch(state, node.id);
          const isSelected = selectedId === node.id;

          const prevDone = i === 0 ? parentDone : state.completedResearch.includes(nodes[i - 1].id);
          const lineColor = completed && prevDone
            ? '#34D399'
            : isActive
            ? '#38BDF8'
            : prevDone
            ? '#F59E0B'
            : '#4A433B';
          const dashed = !prevDone && !isActive;

          return (
            <React.Fragment key={node.id}>
              {/* Vertical Connector Stem */}
              <div className="flex flex-col items-center h-5 w-full relative" aria-hidden="true">
                <svg className="w-6 h-5 overflow-visible" viewBox="0 0 24 20">
                  <line
                    x1="12"
                    y1="0"
                    x2="12"
                    y2="16"
                    stroke={lineColor}
                    strokeWidth={prevDone || isActive ? '2.5' : '2'}
                    strokeDasharray={dashed ? '3 3' : undefined}
                  />
                  <polygon
                    points="8,14 16,14 12,20"
                    fill={lineColor}
                  />
                </svg>
              </div>
              <TreeNodeCard
                node={node}
                completed={completed}
                isActive={isActive}
                prereqsMet={prereqsMet}
                startable={startable}
                isSelected={isSelected}
                activeRemainingSec={activeRemainingSec}
                compact
                onSelect={onSelect}
              />
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};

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
  const [branch, setBranch] = useState<BranchKey>('all');

  const nodeMap = useMemo(
    () => new Map(RESEARCH_NODES.map((n) => [n.id, n])),
    []
  );

  const labSummary = getLabSummary(state);
  const currentCps = getTotalProductionPerSec(state, nowMs);

  const activeDef = state.activeResearch
    ? nodeMap.get(state.activeResearch.id)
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
    () => nodeMap.get(selectedId) || RESEARCH_NODES[0],
    [nodeMap, selectedId]
  );

  const previewCpsAfter = useMemo(() => {
    if (state.completedResearch.includes(selectedNode.id)) return currentCps;
    const simulated: GameState = {
      ...state,
      completedResearch: [...state.completedResearch, selectedNode.id],
    };
    return getTotalProductionPerSec(simulated, nowMs);
  }, [state, selectedNode.id, currentCps, nowMs]);

  const coreNodes = useMemo(
    () =>
      CORE_NODE_IDS.map((id) => nodeMap.get(id)).filter((n): n is ResearchDef =>
        Boolean(n)
      ),
    [nodeMap]
  );

  const coreEdges = useMemo(() => {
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
    for (const child of coreNodes) {
      const cPos = coreNodeCenterPct(child);
      for (const pId of child.prerequisites) {
        const parent = coreNodes.find((n) => n.id === pId);
        if (!parent) continue;
        const pPos = coreNodeCenterPct(parent);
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
  }, [coreNodes, state.completedResearch, state.activeResearch?.id]);

  const handleSelectAndScroll = (id: string) => {
    setSelectedId(id);
    if (branch !== 'all') {
      const isCore = CORE_NODE_IDS.includes(id);
      if (isCore && branch !== 'core') {
        setBranch('core');
      } else if (!isCore) {
        const ownerBranch = (
          Object.keys(BRANCH_CHAINS) as Array<Exclude<BranchKey, 'all' | 'core'>>
        ).find((k) => BRANCH_CHAINS[k].ids.includes(id));
        if (ownerBranch && ownerBranch !== branch) setBranch(ownerBranch);
      }
    }
    window.setTimeout(() => {
      document
        .getElementById(`tech-node-${id}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  const selCompleted = state.completedResearch.includes(selectedNode.id);
  const selActive = state.activeResearch?.id === selectedNode.id;
  const selPrereqsMet = selectedNode.prerequisites.every((p) =>
    state.completedResearch.includes(p)
  );
  const selStartable = canStartResearch(state, selectedNode.id);
  const selShortBonus = getShortBonusLabel(selectedNode);

  return (
    <div className="w-full h-full overflow-y-auto mine-scroll p-3 sm:p-5 pixel-stone-bg">
      <div className="max-w-6xl mx-auto space-y-4 pb-8">
        {/* Compact Lab Header + Live Multipliers */}
        <div className="rounded-2xl bg-[#10263A]/95 border-2 border-[#0B1622] shadow-[inset_0_0_0_1.5px_#38BDF8] p-3.5 sm:p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#0D1E2E] border border-[#38BDF8]/60 flex items-center justify-center shrink-0">
                <FlaskConical className="w-5 h-5 text-[#7DD3FC]" />
              </div>
              <div className="min-w-0">
                <h2 className="font-sans font-extrabold text-base sm:text-lg text-[#FFF9E6] leading-tight truncate">
                  {t(lang, 'research_lab')}
                </h2>
                <p className="text-xs text-[#9BD5F7] font-sans">
                  {state.completedResearch.length} / {RESEARCH_NODES.length} unlocked
                </p>
              </div>
            </div>
            <div className="px-2.5 py-1 rounded-xl bg-[#0B1926] border border-[#2A4E6C] text-xs font-mono-num font-bold text-[#FFE066] shrink-0">
              {Math.round((state.completedResearch.length / Math.max(1, RESEARCH_NODES.length)) * 100)}%
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5">
            <div className="px-2 py-1.5 rounded-xl bg-[#0C1A28] border border-[#23435E] text-center">
              <div className="text-[10px] font-sans font-semibold text-[#8EC5E8]">CPS</div>
              <div className="font-mono-num text-sm sm:text-base font-bold text-[#8BF03B] leading-tight">
                +{labSummary.allProductionPct}%
              </div>
            </div>
            <div className="px-2 py-1.5 rounded-xl bg-[#0C1A28] border border-[#23435E] text-center">
              <div className="text-[10px] font-sans font-semibold text-[#8EC5E8]">TAP</div>
              <div className="font-mono-num text-sm sm:text-base font-bold text-[#FFE066] leading-tight">
                +{labSummary.tapPowerPct}%
              </div>
            </div>
            <div className="px-2 py-1.5 rounded-xl bg-[#0C1A28] border border-[#23435E] text-center">
              <div className="text-[10px] font-sans font-semibold text-[#8EC5E8]">CRYPTO</div>
              <div className="font-mono-num text-sm sm:text-base font-bold text-[#7DD3FC] leading-tight">
                +{labSummary.cryptoRatePct}%
              </div>
            </div>
            <div className="px-2 py-1.5 rounded-xl bg-[#0C1A28] border border-[#23435E] text-center">
              <div className="text-[10px] font-sans font-semibold text-[#8EC5E8]">OFF</div>
              <div className="font-mono-num text-sm sm:text-base font-bold text-[#FDBA74] leading-tight">
                +{labSummary.offlineCapBonusHours}h
              </div>
            </div>
          </div>
        </div>

        {/* Active Research Progress Bar */}
        {activeDef && (
          <div className="rounded-2xl bg-[#2A1F10]/95 border-2 border-[#0D0804] shadow-[inset_0_0_0_1.5px_#F2B738] p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex-1 min-w-[180px] space-y-1.5">
              <div className="flex items-center justify-between gap-2 font-sans text-xs sm:text-sm font-bold text-[#FFF9E6]">
                <span className="truncate">
                  {activeDef.name}{' '}
                  <span className="text-[#8BF03B]">{getShortBonusLabel(activeDef)}</span>
                </span>
                <span className="font-mono-num text-sm text-[#FFE066] shrink-0">
                  {formatDuration(activeRemainingSec)}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[#140D07] border border-[#8A6424] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] to-[#8BF03B] transition-[width] duration-200"
                  style={{ width: `${Math.max(4, activePct)}%` }}
                />
              </div>
            </div>
            <button
              type="button"
              disabled={state.gems < activeDef.costGemsInstant}
              onClick={onInstantFinish}
              className="game-btn btn-sky px-3.5 h-9 text-xs font-sans font-extrabold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Zap className="w-3.5 h-3.5" />
              <GemIcon className="w-3.5 h-3.5" />
              <span className="font-mono-num">{activeDef.costGemsInstant}</span>
            </button>
          </div>
        )}

        {/* Layout: Tech Tree (Left / Bottom) + Selected Inspector (Right / Top) */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.65fr_1fr] gap-4 items-start">
          {/* Selected Node Inspector */}
          <aside className="order-1 lg:order-2 lg:sticky lg:top-2 rounded-2xl bg-[#1C1814]/95 border-2 border-[#0D0906] shadow-[inset_0_0_0_1.5px_#C98A1C] p-3.5 sm:p-4 space-y-3">
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#0F2436] border border-[#38BDF8]/50 flex items-center justify-center shrink-0">
                  <Cpu className="w-5 h-5 text-[#7DD3FC]" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-sans font-semibold text-[#F7D774] uppercase tracking-wide truncate">
                    Tier {selectedNode.tier} · {RESEARCH_CATEGORY_LABELS[selectedNode.category]}
                  </div>
                  <h3 className="font-sans font-extrabold text-sm sm:text-base text-[#FFF9E6] leading-tight truncate">
                    {selectedNode.name}
                  </h3>
                </div>
              </div>
              {selCompleted ? (
                <span className="shrink-0 w-7 h-7 rounded-full bg-[#1D4722] border border-[#34D399] flex items-center justify-center">
                  <Check className="w-4 h-4 text-[#8BF03B]" />
                </span>
              ) : (
                <span className="shrink-0 px-2.5 py-1 rounded-xl bg-[#102E1C] border border-[#34D399]/70 font-mono-num text-xs font-bold text-[#8BF03B]">
                  {selShortBonus}
                </span>
              )}
            </div>

            <p className="font-sans text-xs text-[#DFD5C5] leading-relaxed">
              {selectedNode.description}
            </p>

            {previewCpsAfter > currentCps && !selCompleted && (
              <div className="px-3 py-1.5 rounded-xl bg-[#10261A] border border-[#34D399]/60 flex items-center justify-between gap-2 text-xs font-sans">
                <span className="flex items-center gap-1 text-[#A7F3D0] font-semibold">
                  <Sparkles className="w-3.5 h-3.5" />
                  CPS
                </span>
                <span className="font-mono-num font-bold text-[#FFF9E6]">
                  {formatRate(currentCps)} →{' '}
                  <span className="text-[#8BF03B]">{formatRate(previewCpsAfter)}</span>
                </span>
              </div>
            )}

            {selectedNode.prerequisites.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-sans font-semibold text-[#A99C8A] uppercase">
                  Req:
                </span>
                {selectedNode.prerequisites.map((pId) => {
                  const p = nodeMap.get(pId);
                  const pDone = state.completedResearch.includes(pId);
                  return (
                    <button
                      key={pId}
                      type="button"
                      onClick={() => handleSelectAndScroll(pId)}
                      className={`px-2 py-0.5 rounded-lg text-[10.5px] font-sans font-semibold border transition-colors hover:brightness-110 ${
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

            <div className="grid grid-cols-3 gap-2">
              <div className="p-2 rounded-xl bg-[#12100E] border border-[#3A3026] text-center">
                <div className="text-[10px] font-sans text-[#A99C8A]">Cost</div>
                <div className="font-mono-num text-sm font-bold text-[#FFE899] flex items-center justify-center gap-1">
                  <CoinIcon className="w-3.5 h-3.5 shrink-0" />
                  {formatNumber(selectedNode.costCoins)}
                </div>
              </div>
              <div className="p-2 rounded-xl bg-[#12100E] border border-[#3A3026] text-center">
                <div className="text-[10px] font-sans text-[#A99C8A]">Time</div>
                <div className="font-mono-num text-sm font-bold text-[#7DD3FC] flex items-center justify-center gap-1">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  {formatDuration(selectedNode.durationSec)}
                </div>
              </div>
              <div className="p-2 rounded-xl bg-[#12100E] border border-[#3A3026] text-center">
                <div className="text-[10px] font-sans text-[#A99C8A]">Skip</div>
                <div className="font-mono-num text-sm font-bold text-[#C4B5FD] flex items-center justify-center gap-1">
                  <GemIcon className="w-3.5 h-3.5 shrink-0" />
                  {selectedNode.costGemsInstant}
                </div>
              </div>
            </div>

            {selCompleted ? (
              <div className="py-2.5 rounded-xl bg-[#1D4722] border border-[#34D399] text-center text-xs font-sans font-extrabold text-[#D7FFBF]">
                ✓ ACTIVE
              </div>
            ) : selActive ? (
              <button
                type="button"
                disabled={state.gems < selectedNode.costGemsInstant}
                onClick={onInstantFinish}
                className="game-btn btn-sky w-full h-10 text-xs font-sans font-extrabold flex items-center justify-center gap-1.5"
              >
                <Zap className="w-4 h-4" />
                <span>Finish Now ({selectedNode.costGemsInstant} Gems)</span>
              </button>
            ) : (
              <button
                type="button"
                data-testid={`research-start-${selectedNode.id}`}
                disabled={!selStartable}
                onClick={() => onStartResearch(selectedNode.id)}
                className={`game-btn w-full h-10 text-xs font-sans font-extrabold flex items-center justify-center gap-2 ${
                  selStartable ? 'btn-lime' : 'bg-[#342C24] text-[#9E9283]'
                }`}
              >
                <span>
                  {!selPrereqsMet
                    ? 'Unlock Parent First'
                    : state.activeResearch
                    ? 'Lab Busy'
                    : state.coins < selectedNode.costCoins
                    ? `Need ${formatNumber(selectedNode.costCoins)}`
                    : `Start · ${formatDuration(selectedNode.durationSec)}`}
                </span>
              </button>
            )}
          </aside>

          {/* True Branching Tech Tree Column */}
          <div className="order-2 lg:order-1 space-y-4 min-w-0">
            {/* Wrap-safe branch filter chips */}
            <div className="flex flex-wrap gap-1.5">
              {BRANCH_CHIPS.map((chip) => {
                const active = branch === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setBranch(chip.id)}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-sans font-bold border transition-all whitespace-nowrap ${
                      active
                        ? 'bg-[#FFE066] border-[#B45309] text-[#1F1406] shadow-sm'
                        : 'bg-[#1D1813]/90 border-[#4A3B28] text-[#E5DAC8] hover:border-[#C98A1C]'
                    }`}
                  >
                    {chip.label} <span className="opacity-70 font-mono-num">{chip.count}</span>
                  </button>
                );
              })}
            </div>

            {/* Legend */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[10.5px] font-sans text-[#CFC4B2]">
              <span className="flex items-center gap-1.5 font-semibold text-[#FFE066]">
                <GitBranch className="w-3.5 h-3.5" />
                Connected Tech Tree
              </span>
              <span className="flex items-center gap-2.5">
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#34D399]" /> Done
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#F59E0B]" /> Ready
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#585046]" /> Locked
                </span>
              </span>
            </div>

            {/* CORE 3-COLUMN BRANCHING SVG TREE (ZERO HORIZONTAL OVERFLOW!) */}
            {(branch === 'all' || branch === 'core') && (
              <section className="rounded-2xl bg-[#101821]/95 border-2 border-[#0A0F15] shadow-[inset_0_0_0_1.5px_#2E4B68] p-2.5 sm:p-4">
                <div className="flex items-center justify-between gap-2 mb-2 px-1">
                  <div className="flex items-center gap-1.5">
                    <GitBranch className="w-4 h-4 text-[#7DD3FC]" />
                    <h3 className="font-sans font-extrabold text-xs sm:text-sm text-[#FFF9E6]">
                      Core Trunk
                    </h3>
                  </div>
                  <span className="px-2 py-0.5 rounded-lg bg-black/40 border border-white/10 font-mono-num text-[10px] font-bold text-[#FFE066]">
                    {coreNodes.filter((n) => state.completedResearch.includes(n.id)).length}/
                    {coreNodes.length}
                  </span>
                </div>

                {/* Responsive full-width SVG + positioned 3x6 grid */}
                <div className="relative w-full h-[540px] sm:h-[580px]">
                  <svg
                    className="pointer-events-none absolute inset-0 w-full h-full"
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    {coreEdges.map((e) => {
                      const midY = (e.y1 + e.y2) / 2;
                      const stroke =
                        e.parentDone && e.childDone
                          ? '#34D399'
                          : e.childActive
                          ? '#38BDF8'
                          : e.parentDone
                          ? '#FACC15'
                          : '#585046';
                      return (
                        <path
                          key={e.id}
                          d={`M ${e.x1} ${e.y1} L ${e.x1} ${midY} L ${e.x2} ${midY} L ${e.x2} ${e.y2}`}
                          fill="none"
                          stroke={stroke}
                          strokeWidth={e.parentDone || e.childActive ? 0.9 : 0.55}
                          strokeDasharray={e.parentDone || e.childActive ? undefined : '1.4 1.3'}
                        />
                      );
                    })}
                  </svg>

                  {coreNodes.map((node) => {
                    const pos = coreNodeCenterPct(node);
                    const completed = state.completedResearch.includes(node.id);
                    const isActive = state.activeResearch?.id === node.id;
                    const prereqsMet = node.prerequisites.every((p) =>
                      state.completedResearch.includes(p)
                    );
                    const startable = canStartResearch(state, node.id);
                    const isSelected = selectedId === node.id;

                    return (
                      <div
                        key={node.id}
                        style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 w-[31.5%]"
                      >
                        <TreeNodeCard
                          node={node}
                          completed={completed}
                          isActive={isActive}
                          prereqsMet={prereqsMet}
                          startable={startable}
                          isSelected={isSelected}
                          activeRemainingSec={activeRemainingSec}
                          compact
                          onSelect={setSelectedId}
                        />
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* ALL EXTENDED TECH BRANCHES (Paired Connected Vertical Trees!) */}
            {branch === 'all' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 items-start">
                  <BranchSpine
                    branchKey="mine"
                    state={state}
                    nodeMap={nodeMap}
                    selectedId={selectedId}
                    activeRemainingSec={activeRemainingSec}
                    onSelect={setSelectedId}
                  />
                  <BranchSpine
                    branchKey="asic"
                    state={state}
                    nodeMap={nodeMap}
                    selectedId={selectedId}
                    activeRemainingSec={activeRemainingSec}
                    onSelect={setSelectedId}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 items-start">
                  <BranchSpine
                    branchKey="gpu"
                    state={state}
                    nodeMap={nodeMap}
                    selectedId={selectedId}
                    activeRemainingSec={activeRemainingSec}
                    onSelect={setSelectedId}
                  />
                  <BranchSpine
                    branchKey="power"
                    state={state}
                    nodeMap={nodeMap}
                    selectedId={selectedId}
                    activeRemainingSec={activeRemainingSec}
                    onSelect={setSelectedId}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 items-start">
                  <BranchSpine
                    branchKey="tap"
                    state={state}
                    nodeMap={nodeMap}
                    selectedId={selectedId}
                    activeRemainingSec={activeRemainingSec}
                    onSelect={setSelectedId}
                  />
                  <BranchSpine
                    branchKey="lab"
                    state={state}
                    nodeMap={nodeMap}
                    selectedId={selectedId}
                    activeRemainingSec={activeRemainingSec}
                    onSelect={setSelectedId}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 items-start">
                  <BranchSpine
                    branchKey="crew"
                    state={state}
                    nodeMap={nodeMap}
                    selectedId={selectedId}
                    activeRemainingSec={activeRemainingSec}
                    onSelect={setSelectedId}
                  />
                  <BranchSpine
                    branchKey="offline"
                    state={state}
                    nodeMap={nodeMap}
                    selectedId={selectedId}
                    activeRemainingSec={activeRemainingSec}
                    onSelect={setSelectedId}
                  />
                </div>

                <div className="max-w-sm mx-auto w-full">
                  <BranchSpine
                    branchKey="quantum"
                    state={state}
                    nodeMap={nodeMap}
                    selectedId={selectedId}
                    activeRemainingSec={activeRemainingSec}
                    onSelect={setSelectedId}
                  />
                </div>
              </div>
            )}

            {/* Single Focused Branch Tree */}
            {branch !== 'all' && branch !== 'core' && (
              <div className="max-w-md mx-auto w-full">
                <BranchSpine
                  branchKey={branch}
                  state={state}
                  nodeMap={nodeMap}
                  selectedId={selectedId}
                  activeRemainingSec={activeRemainingSec}
                  onSelect={setSelectedId}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
