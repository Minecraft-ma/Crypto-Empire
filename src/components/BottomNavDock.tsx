import React from 'react';
import {
  ArrowUpCircle,
  Crown,
  FlaskConical,
  Pickaxe,
  ShoppingBag,
  Trophy,
} from 'lucide-react';
import type { NavTab } from '../game/types';

interface BottomNavDockProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  claimableMissionsCount: number;
  hasActiveResearch: boolean;
  canPrestige: boolean;
  theme: 'industrial' | 'obsidian' | 'brass';
}

const ITEMS: {
  id: NavTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'mine', label: 'Mine', shortLabel: 'Mine', icon: Pickaxe },
  { id: 'upgrades', label: 'Upgrades', shortLabel: 'Trade', icon: ArrowUpCircle },
  { id: 'research', label: 'Research', shortLabel: 'Lab', icon: FlaskConical },
  { id: 'missions', label: 'Missions', shortLabel: 'Goals', icon: Trophy },
  { id: 'empire', label: 'Empire', shortLabel: 'Crew', icon: Crown },
  { id: 'shop', label: 'Shop', shortLabel: 'Shop', icon: ShoppingBag },
];

export const BottomNavDock: React.FC<BottomNavDockProps> = ({
  activeTab,
  onSelectTab,
  claimableMissionsCount,
  hasActiveResearch,
  canPrestige,
}) => {
  return (
    <nav
      className="shrink-0 w-full px-1.5 sm:px-4 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] pixel-bottombar grid grid-cols-6 sm:flex sm:items-center sm:justify-center gap-1 sm:gap-2.5 z-20"
      aria-label="Primary navigation"
    >
      {ITEMS.map((item) => {
        const Icon = item.icon;
        const active = activeTab === item.id;
        const alertCount =
          item.id === 'missions'
            ? claimableMissionsCount
            : item.id === 'empire' && canPrestige
            ? 1
            : 0;
        const showProgressText = item.id === 'research' && hasActiveResearch;

        return (
          <button
            key={item.id}
            type="button"
            data-tutorial={`nav-${item.id}`}
            onClick={() => onSelectTab(item.id)}
            aria-label={item.label}
            aria-current={active ? 'page' : undefined}
            className={`game-btn relative min-w-0 sm:flex-1 sm:max-w-[156px] px-0.5 sm:px-2 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 font-pixel font-bold whitespace-nowrap ${
              active
                ? 'btn-gold h-[48px] sm:h-12'
                : 'btn-cream h-[46px] sm:h-10'
            }`}
          >
            <Icon className="w-[18px] h-[18px] sm:w-4 sm:h-4 shrink-0" />
            <span className="text-[8px] leading-none sm:hidden">{item.shortLabel}</span>
            <span className="hidden sm:inline text-[11px] truncate">{item.label}</span>
            {alertCount > 0 && (
              <span className="absolute -top-1.5 -right-1 sm:-top-2 sm:-right-1.5 min-w-[16px] h-[16px] sm:min-w-[18px] sm:h-[18px] px-1 bg-[#E53935] text-white border-2 border-[#1C0B0B] text-[8px] sm:text-[9px] font-pixel font-bold flex items-center justify-center leading-none">
                {alertCount}
              </span>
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
