import React from 'react';
import {
  ArrowUpCircle,
  Crown,
  FlaskConical,
  Pickaxe,
  ShoppingBag,
  Trophy,
} from 'lucide-react';
import { t, type SupportedLanguage } from '../game/i18n';
import type { NavTab } from '../game/types';

interface BottomNavDockProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  claimableMissionsCount: number;
  hasActiveResearch: boolean;
  canStartAnyResearch?: boolean;
  hasCryptoReadyToSell?: boolean;
  canPrestige: boolean;
  canRecruitWorker?: boolean;
  theme: 'industrial' | 'obsidian' | 'brass';
  language?: SupportedLanguage;
}

const ITEMS: {
  id: NavTab;
  key: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'mine', key: 'nav_mine', icon: Pickaxe },
  { id: 'upgrades', key: 'nav_trade', icon: ArrowUpCircle },
  { id: 'research', key: 'nav_lab', icon: FlaskConical },
  { id: 'missions', key: 'nav_goals', icon: Trophy },
  { id: 'empire', key: 'nav_crew', icon: Crown },
  { id: 'shop', key: 'nav_shop', icon: ShoppingBag },
];

export const BottomNavDock: React.FC<BottomNavDockProps> = ({
  activeTab,
  onSelectTab,
  claimableMissionsCount,
  hasActiveResearch,
  canStartAnyResearch = false,
  hasCryptoReadyToSell = false,
  canPrestige,
  canRecruitWorker = false,
  language = 'auto',
}) => {
  return (
    <nav
      className="shrink-0 w-full px-1.5 sm:px-4 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] pixel-bottombar grid grid-cols-6 sm:flex sm:items-center sm:justify-center gap-1 sm:gap-2.5 z-20"
      aria-label="Primary navigation"
    >
      {ITEMS.map((item) => {
        const Icon = item.icon;
        const active = activeTab === item.id;
        const label = t(language, item.key);
        const alertCount =
          item.id === 'missions'
            ? claimableMissionsCount
            : item.id === 'empire' && canPrestige
            ? 1
            : 0;
        const readyDot =
          (item.id === 'upgrades' && hasCryptoReadyToSell) ||
          (item.id === 'research' && canStartAnyResearch && !hasActiveResearch) ||
          (item.id === 'empire' && canRecruitWorker && !canPrestige);
        const showProgressText = item.id === 'research' && hasActiveResearch;

        return (
          <button
            key={item.id}
            type="button"
            data-tutorial={`nav-${item.id}`}
            onClick={() => onSelectTab(item.id)}
            aria-label={label}
            aria-current={active ? 'page' : undefined}
            className={`game-btn relative min-w-0 sm:flex-1 sm:max-w-[156px] px-0.5 sm:px-2 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 font-pixel font-bold whitespace-nowrap ${
              active
                ? 'btn-nav-active -mt-2 h-[54px] sm:h-[52px] z-10'
                : 'btn-cream h-[46px] sm:h-11'
            }`}
          >
            <Icon className={`shrink-0 ${active ? 'w-[22px] h-[22px] sm:w-5 sm:h-5' : 'w-[18px] h-[18px] sm:w-4 sm:h-4'}`} />
            <span className={`leading-none sm:hidden ${active ? 'text-[8px] text-[#FFF9E6] gui-text-outline' : 'text-[8px]'}`}>
              {label}
            </span>
            <span className={`hidden sm:inline text-[11px] truncate ${active ? 'text-[#FFF9E6] gui-text-outline' : ''}`}>
              {label}
            </span>
            {alertCount > 0 && (
              <span className="absolute -top-1.5 -right-1 sm:-top-2 sm:-right-1.5 min-w-[17px] h-[17px] sm:min-w-[19px] sm:h-[19px] px-1 rounded-full bg-[#EF4444] text-white border-2 border-[#1C0B0B] text-[8px] sm:text-[9px] font-pixel font-bold flex items-center justify-center leading-none shadow-md">
                {alertCount}
              </span>
            )}
            {alertCount === 0 && readyDot && (
              <span className="absolute -top-1 -right-0.5 w-3 h-3 rounded-full bg-[#34D399] border-2 border-[#0B2B1B]" />
            )}
            {showProgressText && (
              <span className="absolute top-0.5 right-1 sm:static text-[9px] sm:text-[10px] text-[#0284C7] leading-none">
                *
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
};
