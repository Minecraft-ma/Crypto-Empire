import React, { useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Compass,
  PlaySquare,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { MISSIONS } from '../game/data';
import { getActiveQuest, getMissionProgress } from '../game/engine';
import { formatNumber } from '../game/format';
import { resolveLanguage, t } from '../game/i18n';
import type { ActiveQuest, GameState, MissionKind, MissionMetric, NavTab } from '../game/types';
import { CoinIcon, GemIcon, HubIcon, SatCoinIcon } from './CryptoIcons';

interface MissionsViewProps {
  state: GameState;
  onClaimMission: (missionId: string) => void;
  onClaimMissionDoubledWithAd: (missionId: string) => void;
  onClaimQuest: (doubledByAd: boolean) => void;
  onNavigateTab: (tab: NavTab) => void;
}

const SAT_STEPS: Array<{
  step: number;
  reward: string;
  en: string;
  fr: string;
  es: string;
  de: string;
  pt: string;
  tab: NavTab;
}> = [
  { step: 1, reward: '+1', en: 'Tap', fr: 'Taper', es: 'Tocar', de: 'Tippen', pt: 'Tocar', tab: 'mine' },
  { step: 2, reward: '+1', en: 'Coins', fr: 'Pièces', es: 'Monedas', de: 'Münzen', pt: 'Moedas', tab: 'mine' },
  { step: 3, reward: '+2', en: 'Upgrade', fr: 'Amélio.', es: 'Mejorar', de: 'Ausbau', pt: 'Melhorar', tab: 'mine' },
  { step: 4, reward: '+2', en: 'Rush', fr: 'Rush', es: 'Rush', de: 'Rush', pt: 'Rush', tab: 'mine' },
  { step: 5, reward: '+2', en: 'Lab', fr: 'Labo', es: 'Labo', de: 'Labor', pt: 'Labo', tab: 'research' },
  { step: 6, reward: '+2', en: 'Crew', fr: 'Équipe', es: 'Equipo', de: 'Crew', pt: 'Equipe', tab: 'empire' },
  { step: 7, reward: '+2', en: 'Ad', fr: 'Pub', es: 'Anuncio', de: 'Werb.', pt: 'Anún.', tab: 'shop' },
  { step: 8, reward: '+2', en: 'Sprint', fr: 'Sprint', es: 'Sprint', de: 'Sprint', pt: 'Sprint', tab: 'mine' },
];

function getQuestGuide(
  metric: ActiveQuest['metric'],
  langPref: GameState['settings']['language']
): {
  howTo: string;
  targetTab: NavTab;
} {
  const lang = resolveLanguage(langPref);
  if (metric === 'taps') {
    const map = {
      en: 'Tap directly inside Floor 1 in Mine.',
      fr: 'Tape directement dans l’Étage 1 de la Mine.',
      es: 'Toca dentro del Piso 1 en Mina.',
      de: 'Tippe direkt in Ebene 1 in der Mine.',
      pt: 'Toque dentro do Piso 1 na Mina.',
    };
    return { howTo: map[lang], targetTab: 'mine' };
  }
  if (metric === 'coins') {
    const map = {
      en: 'Earn Coins passively or tap bays to finish faster.',
      fr: 'Gagne des pièces automatiquement ou tape les étages.',
      es: 'Gana monedas automáticamente o toca los pisos.',
      de: 'Sammle automatisch Münzen oder tippe Ebenen.',
      pt: 'Ganhe moedas automaticamente ou toque nos pisos.',
    };
    return { howTo: map[lang], targetTab: 'mine' };
  }
  if (metric === 'upgrades') {
    const map = {
      en: 'Press UPGRADE on any floor in Mine.',
      fr: 'Appuie sur AMÉLIORER sur un étage de la Mine.',
      es: 'Pulsa MEJORAR en cualquier piso de la Mina.',
      de: 'Drücke AUSBAUEN auf einer Ebene in der Mine.',
      pt: 'Toque em MELHORAR em qualquer piso na Mina.',
    };
    return { howTo: map[lang], targetTab: 'mine' };
  }
  if (metric === 'research') {
    const map = {
      en: 'Start any upgrade in Lab.',
      fr: 'Lance une recherche dans le Labo.',
      es: 'Inicia una mejora en el Labo.',
      de: 'Starte eine Forschung im Labor.',
      pt: 'Inicie uma pesquisa no Labo.',
    };
    return { howTo: map[lang], targetTab: 'research' };
  }
  if (metric === 'workers') {
    const map = {
      en: 'Hire or level up a crew member in Crew.',
      fr: 'Recrute ou monte le niveau d’un membre dans Équipe.',
      es: 'Contrata o sube de nivel un miembro en Equipo.',
      de: 'Stelle ein Teammitglied ein oder levele es auf.',
      pt: 'Contrate ou evolua um membro em Equipe.',
    };
    return { howTo: map[lang], targetTab: 'empire' };
  }
  const map = {
    en: 'Watch a free rewarded ad in Mine or Shop.',
    fr: 'Regarde une pub gratuite dans Mine ou Boutique.',
    es: 'Mira un anuncio gratis en Mina o Tienda.',
    de: 'Schau eine kostenlose Werbung in Mine oder Shop.',
    pt: 'Assista um anúncio grátis na Mina ou Loja.',
  };
  return { howTo: map[lang], targetTab: 'shop' };
}

function getMissionActionTarget(metric: MissionMetric): { tab: NavTab; label: string } {
  switch (metric) {
    case 'manual_taps':
    case 'upgrades_bought':
    case 'floors_unlocked':
    case 'coins_earned_session':
    case 'lifetime_coins':
      return { tab: 'mine', label: 'Mine' };
    case 'workers_recruited':
    case 'prestige_count':
      return { tab: 'empire', label: 'Crew' };
    case 'research_completed':
      return { tab: 'research', label: 'Lab' };
    case 'ads_watched':
      return { tab: 'shop', label: 'Shop' };
    default:
      return { tab: 'mine', label: 'Mine' };
  }
}

export const MissionsView: React.FC<MissionsViewProps> = ({
  state,
  onClaimMission,
  onClaimMissionDoubledWithAd,
  onClaimQuest,
  onNavigateTab,
}) => {
  const [filter, setFilter] = useState<MissionKind>('daily');
  const lang = state.settings.language;
  const resolvedLang = resolveLanguage(lang);

  const filtered = [...MISSIONS.filter((m) => m.kind === filter)].sort((a, b) => {
    const aClaimed = state.claimedMissions.includes(a.id) ? 1 : 0;
    const bClaimed = state.claimedMissions.includes(b.id) ? 1 : 0;
    if (aClaimed !== bClaimed) return aClaimed - bClaimed;
    const aReady = getMissionProgress(state, a) >= a.target && !aClaimed ? 0 : 1;
    const bReady = getMissionProgress(state, b) >= b.target && !bClaimed ? 0 : 1;
    return aReady - bReady;
  });

  const activeQuest = getActiveQuest(state);
  const currentStep = activeQuest.stepInCycle ?? ((activeQuest.index - 1) % 8) + 1;
  const questDone = activeQuest.progress >= activeQuest.target;
  const questPct = Math.min(100, Math.round((activeQuest.progress / Math.max(1, activeQuest.target)) * 100));
  const questGuide = getQuestGuide(activeQuest.metric, lang);

  const countByKind = (kind: MissionKind) => MISSIONS.filter((m) => m.kind === kind).length;
  const countClaimable = (kind: MissionKind) =>
    MISSIONS.filter(
      (m) =>
        m.kind === kind &&
        !state.claimedMissions.includes(m.id) &&
        getMissionProgress(state, m) >= m.target
    ).length;

  return (
    <div className="w-full h-full overflow-y-auto mine-scroll p-3 sm:p-5 pixel-stone-bg">
      <div className="max-w-5xl mx-auto space-y-5 pb-8">
        {/* Clean Readable Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="font-sans font-extrabold text-xl sm:text-2xl text-[#FFF9E6] leading-tight">
              {t(lang, 'missions_title')}
            </h2>
            <p className="font-sans text-xs sm:text-sm text-[#CFC4B2] mt-0.5">
              {t(lang, 'missions_sub')}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#1A140F]/95 border-2 border-[#0D0906] shadow-[inset_0_0_0_1px_#6B5228] w-full sm:w-auto">
            {(['daily', 'weekly', 'achievement'] as MissionKind[]).map((kind) => {
              const active = filter === kind;
              const ready = countClaimable(kind);
              const total = countByKind(kind);
              const label =
                kind === 'daily'
                  ? t(lang, 'daily')
                  : kind === 'weekly'
                  ? t(lang, 'weekly')
                  : t(lang, 'goals_short');
              const Icon = kind === 'daily' ? Zap : kind === 'weekly' ? Calendar : Trophy;

              return (
                <button
                  key={kind}
                  type="button"
                  onClick={() => setFilter(kind)}
                  className={`px-2.5 sm:px-3.5 py-2 rounded-xl text-xs font-sans font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-all ${
                    active
                      ? 'bg-[#FFE066] text-[#1F1406] shadow-sm'
                      : 'text-[#E5DAC8] hover:text-[#FFF9E6]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0 hidden sm:block" />
                  <span>{label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono-num font-bold leading-none ${
                      ready > 0
                        ? 'bg-[#EF4444] text-white'
                        : active
                        ? 'bg-black/15 text-[#1F1406]'
                        : 'bg-white/10 text-[#CFC4B2]'
                    }`}
                  >
                    {ready > 0 ? ready : total}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Clean Airy 8-Step SAT Quest Card */}
        <section className="rounded-2xl bg-[#271C0F]/95 border-2 border-[#0D0804] shadow-[inset_0_0_0_1.5px_#F2B738] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <SatCoinIcon className="w-7 h-7 shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] font-sans font-bold uppercase tracking-wide text-[#F7D774]">
                  {t(lang, 'quest_cycle_title')} · {currentStep}/8
                </div>
                <h3 className="font-sans font-extrabold text-base sm:text-lg text-[#FFF9E6] leading-tight truncate">
                  {activeQuest.title}: {activeQuest.detail}
                </h3>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="px-3 py-1 rounded-xl bg-[#142912] border border-[#70E338]/70 font-mono-num text-sm font-bold text-[#A3FF52]">
                +{activeQuest.rewardSat} SAT
              </span>
              <span className="px-3 py-1 rounded-xl bg-[#1A130C] border border-[#8A6424] font-mono-num text-sm font-bold text-[#FFE899]">
                +{formatNumber(activeQuest.rewardCoins)}
              </span>
            </div>
          </div>

          {/* 8-Step Compact Stepper */}
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
            {SAT_STEPS.map((s) => {
              const done = s.step < currentStep;
              const isCurrent = s.step === currentStep;
              const label = s[resolvedLang] || s.en;
              return (
                <button
                  key={s.step}
                  type="button"
                  onClick={() => onNavigateTab(s.tab)}
                  className={`rounded-xl p-1.5 border text-center flex flex-col items-center gap-0.5 transition-all hover:brightness-110 ${
                    done
                      ? 'bg-[#173B1C] border-[#70E338] text-[#D7FFBF]'
                      : isCurrent
                      ? 'bg-[#5A3F13] border-[#FFE066] text-[#FFF9E6] ring-2 ring-[#FFE066]'
                      : 'bg-[#1C150F] border-[#4A3A28] text-[#A89B8B]'
                  }`}
                >
                  <span className="text-[10px] font-sans font-extrabold leading-none">
                    {s.step}{done ? ' ✓' : ''}
                  </span>
                  <span className="text-[11px] font-sans font-semibold leading-tight truncate w-full">
                    {label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Progress Bar + Action */}
          <div className="space-y-3">
            <div className="relative w-full h-6 rounded-full bg-[#140D07] border border-[#8A6424] overflow-hidden">
              <div
                className={`h-full rounded-full transition-[width] duration-200 ${
                  questDone ? 'bg-[#34D399]' : 'bg-gradient-to-r from-[#D97706] to-[#FACC15]'
                }`}
                style={{ width: `${Math.max(questPct > 0 ? 4 : 0, questPct)}%` }}
              />
              <span className="absolute inset-0 flex items-center justify-center font-mono-num text-xs font-bold text-[#FFF9E6] drop-shadow-[1px_1px_0_#140D07]">
                {formatNumber(Math.min(activeQuest.progress, activeQuest.target))} / {formatNumber(activeQuest.target)} ({questPct}%)
              </span>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-sans text-xs sm:text-sm text-[#EFE5D1]">
                <Compass className="w-4 h-4 text-[#FFE066] shrink-0" />
                <span>{questGuide.howTo}</span>
              </div>

              {questDone ? (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onClaimQuest(false)}
                    className="game-btn btn-lime h-9 px-4 text-xs font-sans font-extrabold whitespace-nowrap flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {t(lang, 'quest_claim')} +{activeQuest.rewardSat} SAT
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onClaimQuest(true)}
                    className="game-btn btn-sky h-9 px-3.5 text-xs font-sans font-extrabold whitespace-nowrap flex items-center gap-1.5"
                  >
                    <PlaySquare className="w-3.5 h-3.5" />
                    <span>+{activeQuest.rewardSat * 2}</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigateTab(questGuide.targetTab)}
                  className="game-btn btn-gold h-9 px-4 text-xs font-sans font-extrabold whitespace-nowrap flex items-center justify-center gap-1.5 shrink-0"
                >
                  <span>{t(lang, 'quest_go_action')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Clean High-Readability Quest Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filtered.map((m) => {
            const rawProgress = getMissionProgress(state, m);
            const progress = Math.min(m.target, rawProgress);
            const pct = Math.min(100, Math.round((progress / Math.max(1, m.target)) * 100));
            const claimed = state.claimedMissions.includes(m.id);
            const complete = rawProgress >= m.target;
            const actionTarget = getMissionActionTarget(m.metric);

            return (
              <div
                key={m.id}
                className={`rounded-2xl p-4 border-2 flex flex-col justify-between gap-3 transition-all ${
                  claimed
                    ? 'bg-[#171411]/85 border-[#2E2720] opacity-65'
                    : complete
                    ? 'bg-[#14331B]/95 border-[#34D399]'
                    : 'bg-[#1E1A16]/95 border-[#463A2E]'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-sans font-extrabold text-sm sm:text-base text-[#FFF9E6] leading-snug">
                      {m.title}
                    </h3>
                    {claimed && <CheckCircle2 className="w-5 h-5 text-[#34D399] shrink-0" />}
                  </div>
                  <p className="font-sans text-xs text-[#CFC4B2] leading-snug">
                    {m.description}
                  </p>
                </div>

                {/* Readable Progress Bar */}
                <div className="flex items-center gap-2.5">
                  <div className="flex-1 h-2.5 rounded-full bg-[#120E0B] border border-[#3B332B] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-[width] duration-200 ${
                        complete ? 'bg-[#34D399]' : 'bg-[#F5A623]'
                      }`}
                      style={{ width: `${Math.max(pct > 0 ? 4 : 0, pct)}%` }}
                    />
                  </div>
                  <span className="font-mono-num text-xs font-bold text-[#FFF3D6] shrink-0">
                    {formatNumber(progress)} / {formatNumber(m.target)}
                  </span>
                </div>

                {/* Rewards + Action Row */}
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
                  <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono-num font-bold">
                    {m.rewardCoins > 0 && (
                      <span className="flex items-center gap-1 text-[#FFE29A]">
                        <CoinIcon className="w-3.5 h-3.5" />
                        +{formatNumber(m.rewardCoins)}
                      </span>
                    )}
                    {m.rewardGems > 0 && (
                      <span className="flex items-center gap-1 text-[#7DD3FC]">
                        <GemIcon className="w-3.5 h-3.5" />
                        +{m.rewardGems}
                      </span>
                    )}
                    {m.rewardHub > 0 && (
                      <span className="flex items-center gap-1 text-[#6EE7B7]">
                        <HubIcon className="w-3.5 h-3.5" />
                        +{m.rewardHub}
                      </span>
                    )}
                  </div>

                  {claimed ? (
                    <span className="font-sans text-xs font-bold text-[#34D399]">Claimed</span>
                  ) : complete ? (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        data-testid={`claim-mission-${m.id}`}
                        onClick={() => onClaimMission(m.id)}
                        className="game-btn btn-lime px-3.5 h-8 text-xs font-sans font-extrabold whitespace-nowrap"
                      >
                        {t(lang, 'quest_claim')}
                      </button>
                      <button
                        type="button"
                        onClick={() => onClaimMissionDoubledWithAd(m.id)}
                        className="game-btn btn-sky px-2.5 h-8 text-xs font-sans font-extrabold flex items-center gap-1 whitespace-nowrap"
                      >
                        <PlaySquare className="w-3.5 h-3.5" />
                        <span>x2</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onNavigateTab(actionTarget.tab)}
                      className="game-btn btn-cream px-3 h-8 text-xs font-sans font-bold flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <span>{actionTarget.label}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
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
