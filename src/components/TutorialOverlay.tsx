import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Pickaxe,
  PlaySquare,
  ShoppingBag,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import type { NavTab } from '../game/types';

export const TUTORIAL_STORAGE_KEY = 'crypto_empire_tutorial_done_v1';

interface TutorialStep {
  id: string;
  title: string;
  body: string;
  hint: string;
  targetSelector?: string;
  preferredPosition: 'top' | 'bottom' | 'center';
  tab: NavTab;
  icon: React.ComponentType<{ className?: string }>;
}

const STEPS: TutorialStep[] = [
  {
    id: 'welcome',
    title: 'Welcome to Crypto Empire',
    body: 'Build mining bays, earn Coins every second, and complete endless Missions to stack SAT rewards.',
    hint: 'Follow this quick tour — you can replay it anytime in Settings.',
    preferredPosition: 'center',
    tab: 'mine',
    icon: Sparkles,
  },
  {
    id: 'tap_bay',
    title: 'Tap a Mining Bay',
    body: 'Tap directly inside the sunlit underground bay below to mine bonus Coins and fill Mission #1.',
    hint: 'Try tapping the Floor 1 mining bay now!',
    targetSelector: '[data-tutorial="floor-1"]',
    preferredPosition: 'bottom',
    tab: 'mine',
    icon: Pickaxe,
  },
  {
    id: 'upgrade_bay',
    title: 'Upgrade & Unlock Bays',
    body: 'Spend Coins on the green UPGRADE button to raise your output/s. Use x1, x10, x100, or MAX for bulk upgrades.',
    hint: 'Every 15 levels unlocks a permanent x1.35 speed bonus!',
    targetSelector: '[data-tutorial="upgrade-1"]',
    preferredPosition: 'bottom',
    tab: 'mine',
    icon: ArrowRight,
  },
  {
    id: 'sat_quest',
    title: 'Complete SAT Missions',
    body: 'Each Mission #N awards +1 or +2 SAT when completed. Hit CLAIM when the bar fills — or AD x2 to double the reward!',
    hint: 'Quests cycle forever: Taps → Coins → Upgrades → Rewarded Ad.',
    targetSelector: '[data-tutorial="quest-card"]',
    preferredPosition: 'bottom',
    tab: 'mine',
    icon: HelpCircle,
  },
  {
    id: 'ad_boosts',
    title: 'Free Ad Boosts & Shop',
    body: 'Watch quick Ad 2X and Ad 3X boosts to stack up to 6x income. Open Shop for Free Ad SAT Drops, Gems & Vaults.',
    hint: 'Check the bottom dock anytime to switch tabs.',
    targetSelector: '[data-tutorial="ad-boosts"]',
    preferredPosition: 'bottom',
    tab: 'mine',
    icon: PlaySquare,
  },
  {
    id: 'cash_out',
    title: 'Cash Out & Cloud Save',
    body: 'Tap the CASH / SAT balance at the top to check your EUR value (1 SAT = €0.0001). At €5.00 you can request a payout.',
    hint: 'Sign in with Google inside Settings to sync progress to the cloud.',
    targetSelector: '[data-tutorial="cash-out"]',
    preferredPosition: 'bottom',
    tab: 'mine',
    icon: Wallet,
  },
  {
    id: 'tabs',
    title: 'Explore All Modes',
    body: 'Use Trade to swap crypto coins, Lab for Research, Goals for daily rewards, Crew for workers, and Shop for boosts.',
    hint: 'You are ready to mine — good luck, Lead Miner!',
    targetSelector: '[data-tutorial="nav-shop"]',
    preferredPosition: 'top',
    tab: 'mine',
    icon: ShoppingBag,
  },
];

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface TutorialOverlayProps {
  stepIndex: number;
  totalTaps: number;
  totalUpgrades: number;
  questIndex: number;
  onChangeStep: (nextIndex: number) => void;
  onEnsureTab: (tab: NavTab) => void;
  onComplete: () => void;
  onSkip: () => void;
}

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({
  stepIndex,
  totalTaps,
  totalUpgrades,
  questIndex,
  onChangeStep,
  onEnsureTab,
  onComplete,
  onSkip,
}) => {
  const safeIndex = Math.max(0, Math.min(STEPS.length - 1, stepIndex));
  const step = STEPS[safeIndex];
  const isFirst = safeIndex === 0;
  const isLast = safeIndex === STEPS.length - 1;
  const Icon = step.icon;

  const [targetRect, setTargetRect] = useState<Rect | null>(null);
  const [tapBaseline] = useState(totalTaps);
  const [upgradeBaseline] = useState(totalUpgrades);
  const [questBaseline] = useState(questIndex);

  // Ensure the right tab is active for the current step
  useEffect(() => {
    onEnsureTab(step.tab);
  }, [step.tab, onEnsureTab]);

  // Measure target element cleanly for the non-blocking highlight ring
  useEffect(() => {
    if (!step.targetSelector) {
      setTargetRect(null);
      return;
    }

    const measure = () => {
      const el = document.querySelector(step.targetSelector!) as HTMLElement | null;
      if (!el) {
        setTargetRect(null);
        return;
      }
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) {
        setTargetRect(null);
        return;
      }
      setTargetRect({ top: r.top, left: r.left, width: r.width, height: r.height });
    };

    measure();
    const t = window.setTimeout(measure, 120);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [step.targetSelector, safeIndex]);

  // Gentle auto-feedback when player completes the suggested action
  const stepActionDone =
    (step.id === 'tap_bay' && totalTaps > tapBaseline) ||
    (step.id === 'upgrade_bay' && totalUpgrades > upgradeBaseline) ||
    (step.id === 'sat_quest' && questIndex > questBaseline);

  // Smart card vertical placement so it never overlaps the highlighted target or HUD bars
  const viewportH = typeof window !== 'undefined' ? window.innerHeight : 800;
  let cardPositionClass = 'top-1/2 -translate-y-1/2';
  if (step.preferredPosition === 'top') {
    cardPositionClass = 'top-[68px] sm:top-[78px]';
  } else if (step.preferredPosition === 'bottom') {
    if (targetRect && targetRect.top > viewportH * 0.52) {
      cardPositionClass = 'top-[68px] sm:top-[78px]';
    } else {
      cardPositionClass = 'bottom-[68px] sm:bottom-[76px]';
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 pointer-events-none"
      data-testid="tutorial-overlay"
      role="dialog"
      aria-modal="false"
      aria-label={`Tutorial step ${safeIndex + 1} of ${STEPS.length}: ${step.title}`}
    >
      {/* Non-blocking highlight ring around the live interactive element */}
      {targetRect && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed border-[3px] border-[#FFE066] shadow-[0_0_0_2px_#140D07,0_0_18px_rgba(255,224,102,0.85)] animate-pulse"
          style={{
            top: Math.max(2, targetRect.top - 4),
            left: Math.max(2, targetRect.left - 4),
            width: Math.min(window.innerWidth - 4, targetRect.width + 8),
            height: targetRect.height + 8,
          }}
        />
      )}

      {/* Subtle backdrop dimmer only on Welcome card */}
      {step.preferredPosition === 'center' && (
        <div className="pointer-events-auto fixed inset-0 bg-black/55" onClick={onSkip} />
      )}

      {/* Compact pixel-art guide card */}
      <div
        className={`pointer-events-auto fixed left-1/2 -translate-x-1/2 ${cardPositionClass} w-[calc(100%-1rem)] max-w-md pixel-panel-gold p-3.5 sm:p-4 shadow-[0_10px_30px_rgba(0,0,0,0.65)] space-y-2.5`}
      >
        {/* Header row */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 shrink-0 bg-[#2A1D11] border-2 border-[#120B05] shadow-[inset_0_0_0_1px_#F2B738] flex items-center justify-center">
              <Icon className="w-4 h-4 text-[#FFE066]" />
            </div>
            <div className="min-w-0">
              <div className="text-[9px] font-pixel text-[#FFE29A] tracking-wider leading-none">
                GUIDE · {safeIndex + 1}/{STEPS.length}
              </div>
              <h2 className="text-xs sm:text-sm font-pixel font-bold text-[#FFF9E6] leading-tight mt-0.5 truncate">
                {step.title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            data-testid="tutorial-skip-button"
            onClick={onSkip}
            aria-label="Skip tutorial"
            className="game-btn btn-cream w-7 h-7 flex items-center justify-center shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Body */}
        <p className="text-[11px] sm:text-xs font-pixel text-[#FFF5DC] leading-relaxed">
          {step.body}
        </p>

        <div
          className={`px-2.5 py-1.5 border text-[10px] font-pixel leading-snug ${
            stepActionDone
              ? 'bg-[#1D4A20] border-[#8BF03B] text-[#D8FFAD]'
              : 'bg-[#261A0E] border-[#8A6424] text-[#FFE29A]'
          }`}
        >
          {stepActionDone ? 'Nice! Tap Next to keep going.' : step.hint}
        </div>

        {/* Step dots + navigation buttons */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div className="flex items-center gap-1" aria-hidden="true">
            {STEPS.map((s, idx) => (
              <span
                key={s.id}
                className={`block h-2 border border-[#140D07] transition-all ${
                  idx === safeIndex
                    ? 'w-5 bg-[#FFE066]'
                    : idx < safeIndex
                    ? 'w-2 bg-[#8BF03B]'
                    : 'w-2 bg-[#2B1F13]'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isFirst && (
              <button
                type="button"
                data-testid="tutorial-prev-button"
                onClick={() => onChangeStep(safeIndex - 1)}
                className="game-btn btn-cream h-8 px-2.5 text-[10px] font-pixel font-bold flex items-center gap-0.5"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>BACK</span>
              </button>
            )}
            <button
              type="button"
              data-testid={isLast ? 'tutorial-done-button' : 'tutorial-next-button'}
              onClick={() => (isLast ? onComplete() : onChangeStep(safeIndex + 1))}
              className={`game-btn h-8 px-3 text-[10px] font-pixel font-bold flex items-center gap-0.5 ${
                isLast || stepActionDone ? 'btn-lime' : 'btn-gold'
              }`}
            >
              <span>{isLast ? 'PLAY!' : 'NEXT'}</span>
              {!isLast && <ChevronRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
