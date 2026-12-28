import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Compass, PlaySquare, Sparkles } from 'lucide-react';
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
  { step: 1, reward: '+1', en: 'Tap Bay', fr: 'Taper', es: 'Tocar', de: 'Tippen', pt: 'Tocar', tab: 'mine' },
  { step: 2, reward: '+1', en: 'Coins', fr: 'Pièces', es: 'Monedas', de: 'Münzen', pt: 'Moedas', tab: 'mine' },
  { step: 3, reward: '+2', en: 'Upgrade', fr: 'Amélio.', es: 'Mejorar', de: 'Ausbau', pt: 'Melhorar', tab: 'mine' },
  { step: 4, reward: '+2', en: 'Trade', fr: 'Échange', es: 'Cambio', de: 'Handel', pt: 'Troca', tab: 'upgrades' },
  { step: 5, reward: '+2', en: 'Lab Tech', fr: 'Labo', es: 'Labo', de: 'Labor', pt: 'Labo', tab: 'research' },
  { step: 6, reward: '+2', en: 'Crew', fr: 'Équipe', es: 'Equipo', de: 'Crew', pt: 'Equipe', tab: 'empire' },
  { step: 7, reward: '+2', en: '1 Ad', fr: '1 Pub', es: '1 Anuncio', de: '1 Werb.', pt: '1 Anún.', tab: 'shop' },
  { step: 8, reward: '+2', en: 'Boss Tap', fr: 'Sprint', es: 'Sprint', de: 'Sprint', pt: 'Sprint', tab: 'mine' },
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
      en: 'Go to Mine and tap directly inside the Floor 1 mining bay (on the miner & machines).',
      fr: 'Va dans Mine et tape directement sur l’image souterraine de l’Étage 1 (le mineur et les machines).',
      es: 'Ve a Mina y toca directamente dentro de la bahía del Piso 1.',
      de: 'Gehe zu Mine und tippe direkt in das Abteil von Ebene 1.',
      pt: 'Vá para Mina e toque diretamente dentro do Piso 1.',
    };
    return { howTo: map[lang], targetTab: 'mine' };
  }
  if (metric === 'coins') {
    const map = {
      en: 'Your rigs earn Coins every second automatically — tap Floor 1 to finish even faster.',
      fr: 'Tes étages gagnent des pièces chaque seconde — tape sur l’Étage 1 pour aller plus vite.',
      es: 'Tus pisos producen monedas cada segundo — toca el Piso 1 para acelerar.',
      de: 'Deine Ebenen sammeln automatisch Münzen — tippe Ebene 1 für extra Tempo.',
      pt: 'Seus pisos geram moedas por segundo — toque no Piso 1 para acelerar.',
    };
    return { howTo: map[lang], targetTab: 'mine' };
  }
  if (metric === 'upgrades') {
    const map = {
      en: 'Open Mine and press the green UPGRADE button beside any mining bay to boost CPS.',
      fr: 'Va dans Mine et appuie sur le bouton vert AMÉLIORER à côté d’un étage.',
      es: 'Abre Mina y pulsa el botón verde MEJORAR junto a cualquier piso.',
      de: 'Öffne Mine und tippe auf den grünen AUSBAUEN-Button neben einer Ebene.',
      pt: 'Abra Mina e clique no botão verde MELHORAR ao lado de qualquer piso.',
    };
    return { howTo: map[lang], targetTab: 'mine' };
  }
  if (metric === 'exchange') {
    const map = {
      en: 'Open Trade and press the green SELL ALL CRYPTO button to convert mined crypto into bonus Coins!',
      fr: 'Ouvre Échange et clique sur TOUT VENDRE pour convertir ta crypto minée en pièces bonus !',
      es: 'Abre Cambio y pulsa VENDER TODO para convertir tu cripto en monedas.',
      de: 'Öffne Handel und tippe auf ALLES VERKAUFEN, um Krypto in Münzen zu tauschen.',
      pt: 'Abra Troca e clique em VENDER TUDO para trocar sua cripto por moedas.',
    };
    return { howTo: map[lang], targetTab: 'upgrades' };
  }
  if (metric === 'research') {
    const map = {
      en: 'Open Lab and buy any glowing green node on the Tech Tree for permanent +% production boosts!',
      fr: 'Ouvre Labo et lance une recherche verte dans l’arbre pour obtenir un boost +% permanent !',
      es: 'Abre Lab y activa cualquier nodo verde en el árbol para ganar bonos +% permanentes.',
      de: 'Öffne Labor und starte eine grüne Technologie für dauerhafte +%-Boni!',
      pt: 'Abra Lab e inicie qualquer pesquisa verde para bônus +% permanentes!',
    };
    return { howTo: map[lang], targetTab: 'research' };
  }
  if (metric === 'workers') {
    const map = {
      en: 'Open Crew and recruit a worker (or level up an existing worker) to multiply bay output.',
      fr: 'Ouvre Équipe et recrute un mineur (ou monte son niveau) pour multiplier ta production.',
      es: 'Abre Equipo y contrata o mejora un trabajador para multiplicar la producción.',
      de: 'Öffne Crew und stelle einen Arbeiter ein (oder levele ihn auf).',
      pt: 'Abra Equipe e contrate ou evolua um trabalhador para multiplicar os ganhos.',
    };
    return { howTo: map[lang], targetTab: 'empire' };
  }
  const map = {
    en: 'Tap AD 2X / AD 3X in Mine or watch any Free Reward Ad in Shop for +2 SAT AND multiplied Coins!',
    fr: 'Lance AD 2X / AD 3X dans Mine ou une pub gratuite dans Boutique (+2 SAT + bonus Coins !).',
    es: 'Mira 1 anuncio AD 2X / AD 3X en Mina o en la Tienda (+2 SAT y monedas extra).',
    de: 'Schaue 1 Belohnungs-Werbung in Mine oder Shop (+2 SAT und Boost!).',
    pt: 'Assista 1 anúncio AD 2X / AD 3X na Mina ou na Loja (+2 SAT e bônus).',
  };
  return { howTo: map[lang], targetTab: 'shop' };
}

function getMissionActionTarget(metric: MissionMetric): { tab: NavTab; hint: string } {
  switch (metric) {
    case 'manual_taps':
      return { tab: 'mine', hint: 'Open Mine → Tap inside Floor 1 bay' };
    case 'upgrades_bought':
    case 'floors_unlocked':
      return { tab: 'mine', hint: 'Open Mine → Press green UPGRADE / UNLOCK BAY' };
    case 'workers_recruited':
    case 'prestige_count':
      return { tab: 'empire', hint: 'Open Crew → Hire Crew or Prestige' };
    case 'research_completed':
      return { tab: 'research', hint: 'Open Lab → Buy a glowing Tech Tree node' };
    case 'crypto_exchanged':
      return { tab: 'upgrades', hint: 'Open Trade → Press SELL ALL CRYPTO' };
    case 'ads_watched':
      return { tab: 'shop', hint: 'Open Shop or Mine → Watch 1 Rewarded Ad' };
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
  const currentStep = activeQuest.stepInCycle ?? ((activeQuest.index - 1) % 8) + 1;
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
                      : ready > 0
                      ? 'text-[#8BF03B]'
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

        {/* FEATURED 8-STEP SAT QUEST ROADMAP (Mine · Coins · Upgrade · Trade · Lab · Crew · Ad · Boss) */}
        <section className="pixel-panel-gold p-4 space-y-3.5 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <SatCoinIcon className="w-6 h-6 shrink-0" />
              <div>
                <div className="text-[10px] font-pixel uppercase tracking-wider text-[#FFE29A]">
                  {t(lang, 'quest_cycle_title')} (+14 SAT / cycle)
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

          {/* Interactive 8-Step Visual Stepper (tap any step to visit that feature!) */}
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
                  className={`p-1.5 border-2 text-center flex flex-col items-center justify-between gap-0.5 transition-transform hover:brightness-110 ${
                    done
                      ? 'bg-[#1D4722] border-[#70E338] text-[#D7FFBF]'
                      : isCurrent
                      ? 'bg-[#5A3F13] border-[#FFE066] text-[#FFF9E6] ring-2 ring-[#FFE066]'
                      : 'bg-[#211912] border-[#4A3A28] text-[#9E9283]'
                  }`}
                >
                  <span className="text-[8px] font-pixel font-bold leading-none">
                    {s.step} {done ? '✓' : ''}
                  </span>
                  <span className="text-[9px] font-pixel leading-tight truncate w-full">
                    {label}
                  </span>
                  <span className="text-[8px] font-mono-num text-[#FB923C] leading-none">
                    {s.reward} SAT
                  </span>
                </button>
              );
            })}
          </div>

          {/* Active SAT Quest Progress Bar + Crystal-Clear Instruction */}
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
