import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Compass, PlaySquare, Sparkles } from 'lucide-react';
import { MISSIONS } from '../game/data';
import { getActiveQuest, getMissionProgress } from '../game/engine';
import { formatNumber } from '../game/format';
import { resolveLanguage, t } from '../game/i18n';
import type { GameState, MissionKind, MissionMetric, NavTab } from '../game/types';
import { CoinIcon, GemIcon, HubIcon, SatCoinIcon } from './CryptoIcons';

interface MissionsViewProps {
  state: GameState;
  onClaimMission: (missionId: string) => void;
  onClaimMissionDoubledWithAd: (missionId: string) => void;
  onClaimQuest: (doubledByAd: boolean) => void;
  onNavigateTab: (tab: NavTab) => void;
}

const SAT_STEPS = [
  { step: 1, key: 'tap', reward: '+1 SAT', en: 'Tap Floor 1 Bay', fr: 'Taper Étage 1', es: 'Tocar Piso 1', de: 'Ebene 1 tippen', pt: 'Tocar Piso 1', tab: 'mine' as NavTab },
  { step: 2, key: 'coins', reward: '+1 SAT', en: 'Earn Coins', fr: 'Gagner Pièces', es: 'Ganar Monedas', de: 'Münzen sammeln', pt: 'Ganhar Moedas', tab: 'mine' as NavTab },
  { step: 3, key: 'upgrade', reward: '+2 SAT', en: 'Upgrade Rigs', fr: 'Améliorer', es: 'Mejorar', de: 'Ausbauen', pt: 'Melhorar', tab: 'mine' as NavTab },
  { step: 4, key: 'ad', reward: '+2 SAT', en: 'Watch 1 Ad', fr: 'Voir 1 Pub', es: 'Ver 1 Anuncio', de: '1 Werbung', pt: 'Ver 1 Anúncio', tab: 'shop' as NavTab },
  { step: 5, key: 'boss', reward: '+2 SAT', en: 'Boss Tap Sprint', fr: 'Sprint Taps', es: 'Sprint Taps', de: 'Tipp-Sprint', pt: 'Sprint Toques', tab: 'mine' as NavTab },
];

function getQuestGuide(metric: 'taps' | 'coins' | 'upgrades' | 'ads', langPref: GameState['settings']['language']): {
  howTo: string;
  targetTab: NavTab;
} {
  const lang = resolveLanguage(langPref);
  if (metric === 'taps') {
    const map = {
      en: 'Go to Mine tab and tap directly inside the sunlit Floor 1 mining bay artwork (on the miner & rigs).',
      fr: 'Va dans l’onglet Mine et tape directement sur l’image souterraine de l’Étage 1 (sur le mineur et les machines).',
      es: 'Ve a Mina y toca directamente dentro de la bahía del Piso 1 (sobre el minero y las máquinas).',
      de: 'Gehe zu Mine und tippe direkt in das beleuchtete Abteil von Ebene 1 (auf die Maschinen).',
      pt: 'Vá para Mina e toque diretamente dentro da área subterrânea do Piso 1 (nas máquinas).',
    };
    return { howTo: map[lang], targetTab: 'mine' };
  }
  if (metric === 'coins') {
    const map = {
      en: 'Coins fill up automatically every second from your bays, or tap Floor 1 repeatedly to finish faster.',
      fr: 'Les pièces montent automatiquement chaque seconde, ou tape sur l’Étage 1 pour aller plus vite.',
      es: 'Las monedas suben cada segundo automáticamente, o toca el Piso 1 para acelerar.',
      de: 'Münzen steigen automatisch pro Sekunde — oder tippe auf Ebene 1, um es zu beschleunigen.',
      pt: 'As moedas sobem automaticamente a cada segundo, ou toque no Piso 1 para acelerar.',
    };
    return { howTo: map[lang], targetTab: 'mine' };
  }
  if (metric === 'upgrades') {
    const map = {
      en: 'Go to Mine or Trade and press the green UPGRADE button beside any unlocked mining bay.',
      fr: 'Va dans Mine ou Échange et appuie sur le bouton vert AMÉLIORER à côté d’un étage.',
      es: 'Ve a Mina o Cambio y pulsa el botón verde MEJORAR junto a cualquier piso.',
      de: 'Gehe zu Mine oder Handel und tippe neben einem Abteil auf den grünen AUSBAUEN-Button.',
      pt: 'Vá para Mina ou Troca e clique no botão verde MELHORAR ao lado de qualquer piso.',
    };
    return { howTo: map[lang], targetTab: 'mine' };
  }
  const map = {
    en: 'Tap AD 2X / AD 3X at the top of the Mine tab, or open Shop and watch any Free Ad Reward.',
    fr: 'Appuie sur AD 2X / AD 3X dans Mine ou ouvre Boutique pour lancer 1 pub récompensée.',
    es: 'Pulsa AD 2X / AD 3X en Mina o ve a Tienda y mira 1 anuncio gratuito.',
    de: 'Tippe auf AD 2X / AD 3X in der Mine oder schaue eine kostenlose Belohnungs-Werbung im Shop.',
    pt: 'Toque em AD 2X / AD 3X na Mina ou abra Loja e assista a 1 anúncio gratuito.',
  };
  return { howTo: map[lang], targetTab: 'shop' };
}

function getMissionActionTarget(metric: MissionMetric): { tab: NavTab; hint: string } {
  switch (metric) {
    case 'manual_taps':
      return { tab: 'mine', hint: 'Open Mine -> Tap inside Floor 1 bay' };
    case 'upgrades_bought':
    case 'floors_unlocked':
      return { tab: 'mine', hint: 'Open Mine -> Tap green UPGRADE / UNLOCK BAY' };
    case 'workers_recruited':
    case 'prestige_count':
      return { tab: 'empire', hint: 'Open Crew tab -> Hire Crew or Prestige' };
    case 'research_completed':
      return { tab: 'research', hint: 'Open Lab tab -> Start a node on the Tech Tree' };
    case 'crypto_exchanged':
      return { tab: 'upgrades', hint: 'Open Trade tab -> Convert mined Crypto' };
    case 'ads_watched':
      return { tab: 'shop', hint: 'Open Shop or Mine -> Watch 1 Rewarded Ad' };
    default:
      return { tab: 'mine', hint: 'Keep mining & upgrading bays in Mine' };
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
  const filtered = MISSIONS.filter((m) => m.kind === filter);

  const activeQuest = getActiveQuest(state);
  const currentStep = activeQuest.stepInCycle ?? ((activeQuest.index - 1) % 5) + 1;
  const questDone = activeQuest.progress >= activeQuest.target;
  const questPct = Math.min(100, Math.round((activeQuest.progress / Math.max(1, activeQuest.target)) * 100));
  const questGuide = getQuestGuide(activeQuest.metric, lang);

  const countClaimable = (kind: MissionKind) =>
    MISSIONS.filter(
      (m) =>
        m.kind === kind &&
        !state.claimedMissions.includes(m.id) &&
        getMissionProgress(state, m) >= m.target
    ).length;

  return (
    <div className="w-full h-full overflow-y-auto mine-scroll p-3 sm:p-5 pixel-stone-bg">
      <div className="max-w-5xl mx-auto space-y-5 pb-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3">
          <div>
            <h2 className="font-display font-bold text-base sm:text-xl tracking-wide text-[#F5F0E6]">
              {t(lang, 'missions_title')}
            </h2>
            <p className="text-[11px] sm:text-xs text-[#E2D7C3] mt-1">
              {t(lang, 'missions_sub')}
            </p>
          </div>

          <div className="grid grid-cols-3 sm:flex items-center gap-1 p-1 bg-[#241F1B] border-2 border-[#140E08] w-full sm:w-auto">
            {(['daily', 'weekly', 'achievement'] as MissionKind[]).map((kind) => {
              const active = filter === kind;
              const ready = countClaimable(kind);
              const label =
                kind === 'daily'
                  ? t(lang, 'daily')
                  : kind === 'weekly'
                  ? t(lang, 'weekly')
                  : t(lang, 'achievements');
              const shortLabel =
                kind === 'daily'
                  ? t(lang, 'daily')
                  : kind === 'weekly'
                  ? t(lang, 'weekly')
                  : t(lang, 'goals_short');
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

        {/* FEATURED 5-STEP SAT QUEST ROADMAP & ACTIVE QUEST */}
        <section className="pixel-panel-gold p-4 space-y-3.5 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <SatCoinIcon className="w-6 h-6 shrink-0" />
              <div>
                <div className="text-[10px] font-pixel uppercase tracking-wider text-[#FFE29A]">
                  {t(lang, 'quest_cycle_title')}
                </div>
                <h3 className="text-sm sm:text-base font-pixel font-bold text-[#FFF9E6]">
                  {activeQuest.title}: {activeQuest.detail}
                </h3>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 bg-[#1A130C] border border-[#8A6424] font-mono-num text-base font-bold text-[#A3FF52]">
                +{activeQuest.rewardSat} SAT
              </span>
              <span className="px-2.5 py-1 bg-[#1A130C] border border-[#8A6424] font-mono-num text-base font-bold text-[#FFE899]">
                +{formatNumber(activeQuest.rewardCoins)}
              </span>
            </div>
          </div>

          {/* 5-Step Visual Stepper */}
          <div className="grid grid-cols-5 gap-1.5">
            {SAT_STEPS.map((s) => {
              const done = s.step < currentStep;
              const isCurrent = s.step === currentStep;
              const label = s[resolvedLang] || s.en;
              return (
                <div
                  key={s.step}
                  className={`p-1.5 sm:p-2 border-2 text-center flex flex-col items-center justify-between gap-1 ${
                    done
                      ? 'bg-[#1D4722] border-[#70E338] text-[#D7FFBF]'
                      : isCurrent
                      ? 'bg-[#5A3F13] border-[#FFE066] text-[#FFF9E6] ring-1 ring-[#FFE066]'
                      : 'bg-[#211912] border-[#4A3A28] text-[#9E9283]'
                  }`}
                >
                  <span className="text-[9px] font-pixel font-bold leading-none">
                    #{s.step} {done ? '✓' : ''}
                  </span>
                  <span className="text-[8px] sm:text-[10px] font-pixel leading-tight line-clamp-2">
                    {label}
                  </span>
                  <span className="text-[8px] sm:text-[9px] font-mono-num text-[#FB923C] leading-none">
                    {s.reward}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Active SAT Quest Progress Bar */}
          <div className="space-y-2">
            <div className="relative w-full h-6 bg-[#140D07] border-2 border-[#8A6424] overflow-hidden">
              <div
                className={`h-full transition-[width] duration-200 ${
                  questDone ? 'bg-[#34D399]' : 'bg-gradient-to-r from-[#D97706] to-[#FACC15]'
                }`}
                style={{ width: `${questPct}%` }}
              />
              <span className="absolute inset-0 flex items-center justify-center font-mono-num text-sm font-bold text-[#FFF9E6] drop-shadow-[1px_1px_0_#140D07]">
                {formatNumber(Math.min(activeQuest.progress, activeQuest.target))} / {formatNumber(activeQuest.target)} ({questPct}%)
              </span>
            </div>

            {/* Crystal-clear "How to do it" instruction + Direct Action button */}
            <div className="p-2.5 bg-[#1D150E] border border-[#6E5120] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-start gap-2 text-xs text-[#FFF3D6] leading-snug">
                <Compass className="w-4 h-4 text-[#FFE066] shrink-0 mt-0.5" />
                <span>{questGuide.howTo}</span>
              </div>

              {questDone ? (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onClaimQuest(false)}
                    className="game-btn btn-lime h-9 px-3.5 text-xs font-pixel font-bold whitespace-nowrap flex items-center gap-1"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {t(lang, 'quest_claim')} +{activeQuest.rewardSat} SAT
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onClaimQuest(true)}
                    className="game-btn btn-sky h-9 px-3 text-xs font-pixel font-bold whitespace-nowrap flex items-center gap-1"
                  >
                    <PlaySquare className="w-3.5 h-3.5" />
                    <span>
                      {t(lang, 'quest_double_ad')} (+{activeQuest.rewardSat * 2})
                    </span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigateTab(questGuide.targetTab)}
                  className="game-btn btn-gold h-9 px-3.5 text-xs font-pixel font-bold whitespace-nowrap flex items-center justify-center gap-1.5 shrink-0"
                >
                  <span>{t(lang, 'quest_go_action')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </section>

        {/* DAILY / WEEKLY / ACHIEVEMENT QUEST LIST */}
        <div className="space-y-2.5">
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
                  <p className="text-xs text-[#E2D7C3]">{m.description}</p>
                  {!claimed && !complete && (
                    <div className="text-[11px] text-[#FFE29A]/90 font-pixel">
                      → {actionTarget.hint}
                    </div>
                  )}

                  {/* Progress bar */}
                  <div className="flex items-center gap-2.5 pt-0.5">
                    <div className="flex-1 h-2.5 bg-[#14110F] border border-[#3B332B] overflow-hidden">
                      <div
                        className={`h-full ${complete ? 'bg-[#34D399]' : 'bg-[#F5A623]'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="font-mono-num text-xs text-[#FFF3D6] shrink-0">
                      {formatNumber(progress)} / {formatNumber(m.target)}
                    </span>
                  </div>

                  {/* Reward line */}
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
                    <span className="text-[#D4C8B4]">+{m.rewardXp} XP</span>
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
                        className="game-btn btn-lime px-4 h-9 text-xs font-bold whitespace-nowrap"
                      >
                        {t(lang, 'quest_claim')}
                      </button>
                      <button
                        type="button"
                        onClick={() => onClaimMissionDoubledWithAd(m.id)}
                        className="game-btn btn-sky px-3 h-9 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                        title="Watch rewarded video to claim 2x rewards"
                      >
                        <PlaySquare className="w-3.5 h-3.5" />
                        <span>{t(lang, 'quest_double_ad')}</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onNavigateTab(actionTarget.tab)}
                      className="game-btn btn-cream px-3 h-8 text-[10px] font-pixel font-bold flex items-center gap-1 whitespace-nowrap"
                    >
                      <span>{t(lang, 'quest_go_action')}</span>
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
