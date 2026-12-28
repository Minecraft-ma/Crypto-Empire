import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Coins,
  Flame,
  Pickaxe,
  PlaySquare,
  Sparkles,
  Trophy,
  Wallet,
  X,
} from 'lucide-react';
import { resolveLanguage, type ResolvedLanguage, type SupportedLanguage } from '../game/i18n';
import type { NavTab } from '../game/types';

export const TUTORIAL_STORAGE_KEY = 'crypto_empire_tutorial_done_v2';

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

const STEPS_BY_LANG: Record<ResolvedLanguage, TutorialStep[]> = {
  en: [
    {
      id: 'welcome',
      title: 'Welcome & SAT Guide',
      body: 'To earn Coins and SAT rewards, follow the 5-Step SAT Quest Cycle shown in the top banner. Every completed cycle grants +8 to +16 SAT.',
      hint: 'Let us walk through where to tap and all 5 SAT Quests!',
      preferredPosition: 'center',
      tab: 'mine',
      icon: Sparkles,
    },
    {
      id: 'sat_q1_tap',
      title: 'SAT Quest 1/5: Tap the Mine Bay!',
      body: 'Tap directly inside the sunlit Floor 1 mining bay (right on the miner & rigs — NOT the sky). Each tap earns instant Coins and advances Quest 1/5.',
      hint: 'Try tapping inside the glowing Floor 1 bay below right now!',
      targetSelector: '[data-tutorial="floor-1"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: Pickaxe,
    },
    {
      id: 'sat_q2_coins',
      title: 'SAT Quest 2/5: Earn Coins',
      body: 'Quest 2/5 fills automatically from idle rigs + tapping inside any unlocked bay. Watch the top SAT Quest card fill up to claim +1 SAT (+2 SAT with Ad).',
      hint: 'Your bays mine Coins every second automatically!',
      targetSelector: '[data-tutorial="quest-card"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: Coins,
    },
    {
      id: 'sat_q3_upgrade',
      title: 'SAT Quest 3/5: Upgrade Machines',
      body: 'Tap the green UPGRADE button beside Floor 1 (or open the Trade tab) to boost rig level and complete Quest 3/5 for +2 SAT.',
      hint: 'Save 3,000 Coins to unlock Bay #2 and 1.25M Coins for Bay #5!',
      targetSelector: '[data-tutorial="upgrade-1"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: ArrowRight,
    },
    {
      id: 'sat_q4_ad',
      title: 'SAT Quest 4/5: Watch 1 Ad Boost',
      body: 'Tap AD 2X or AD 3X (or visit the Shop tab) to watch one short rewarded ad. That completes Quest 4/5 (+2 SAT) AND multiplies all Coin output up to 6x!',
      hint: 'Always check AD x2 on Quest Claim to double your SAT reward!',
      targetSelector: '[data-tutorial="ad-boosts"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: PlaySquare,
    },
    {
      id: 'sat_q5_boss',
      title: 'SAT Quest 5/5: Boss Tap Sprint',
      body: 'Quest 5/5 is a fast tap sprint back inside the Mine bays for +2 SAT (+4 SAT with AD x2). Clearing Quest 5 starts the next higher-paying SAT cycle!',
      hint: 'Open Goals anytime to see all 5 steps and jump straight to each action.',
      targetSelector: '[data-tutorial="nav-missions"]',
      preferredPosition: 'top',
      tab: 'mine',
      icon: Flame,
    },
    {
      id: 'cash_out',
      title: 'Withdraw Real SAT & Tech Tree',
      body: 'Tap SAT · CASH at the top to open the EUR/Crypto Withdrawal Portal (€5.00 min = 50,000 SAT). Explore Lab for the Skill Tree and Crew for workers.',
      hint: 'You are ready — tap Floor 1 and build your Crypto Empire!',
      targetSelector: '[data-tutorial="cash-out"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: Wallet,
    },
  ],
  fr: [
    {
      id: 'welcome',
      title: 'Bienvenue & Guide des 5 Quêtes SAT',
      body: 'Suis le cycle des 5 Quêtes SAT affiché en haut pour gagner des Pièces et des SAT réels (8 à 16 SAT par cycle complet).',
      hint: 'Découvre où taper pour miner et comment réussir les 5 quêtes !',
      preferredPosition: 'center',
      tab: 'mine',
      icon: Sparkles,
    },
    {
      id: 'sat_q1_tap',
      title: 'Quête SAT 1/5 : Taper la Mine !',
      body: 'Tape directement sur la zone souterraine de l’Étage 1 (sur le mineur et les machines). Chaque appui génère des pièces et valide la Quête 1/5.',
      hint: 'Essaie de taper dans l’Étage 1 encadré ci-dessous !',
      targetSelector: '[data-tutorial="floor-1"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: Pickaxe,
    },
    {
      id: 'sat_q2_coins',
      title: 'Quête SAT 2/5 : Gagner des Pièces',
      body: 'La Quête 2/5 se remplit automatiquement grâce à tes machines + tes appuis. Clique sur RÉCLAMER (ou PUB x2) quand la barre est pleine.',
      hint: 'Tes étages produisent des pièces chaque seconde.',
      targetSelector: '[data-tutorial="quest-card"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: Coins,
    },
    {
      id: 'sat_q3_upgrade',
      title: 'Quête SAT 3/5 : Améliorer',
      body: 'Appuie sur le bouton vert AMÉLIORER à côté de l’Étage 1 pour augmenter ton niveau et valider la Quête 3/5 (+2 SAT).',
      hint: 'L’Étage 2 coûte 3 000 pièces et l’Étage 5 coûte 1,25 M !',
      targetSelector: '[data-tutorial="upgrade-1"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: ArrowRight,
    },
    {
      id: 'sat_q4_ad',
      title: 'Quête SAT 4/5 : Regarder 1 Pub',
      body: 'Appuie sur AD 2X ou AD 3X pour lancer une courte pub récompensée : cela valide la Quête 4/5 (+2 SAT) et multiplie tes revenus jusqu’à x6 !',
      hint: 'Utilise PUB x2 pour doubler tes gains de quête SAT.',
      targetSelector: '[data-tutorial="ad-boosts"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: PlaySquare,
    },
    {
      id: 'sat_q5_boss',
      title: 'Quête SAT 5/5 : Sprint Final & Quêtes',
      body: 'La Quête 5/5 est un sprint de taps dans la Mine (+2 SAT ou +4 SAT en PUB x2), puis le cycle recommence au palier supérieur. L’onglet Quêtes détaille chaque étape.',
      hint: 'Tu peux aussi ouvrir Quêtes pour suivre tout le cycle.',
      targetSelector: '[data-tutorial="nav-missions"]',
      preferredPosition: 'top',
      tab: 'mine',
      icon: Trophy,
    },
    {
      id: 'cash_out',
      title: 'Retrait EUR / Crypto & Arbre Labo',
      body: 'Appuie sur SAT · RETRAIT en haut pour ouvrir le portail de retrait (seuil 5,00 € = 50 000 SAT). Utilise Labo pour l’arbre de compétences et Équipe pour recruter.',
      hint: 'Bon minage !',
      targetSelector: '[data-tutorial="cash-out"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: Wallet,
    },
  ],
  es: [
    {
      id: 'welcome',
      title: 'Guía de las 5 Misiones SAT',
      body: 'Completa el ciclo de 5 Misiones SAT para ganar Monedas y SAT reales. Aquí verás exactamente dónde tocar.',
      hint: 'Vamos paso a paso por la Mina y las 5 misiones.',
      preferredPosition: 'center',
      tab: 'mine',
      icon: Sparkles,
    },
    {
      id: 'sat_q1_tap',
      title: 'Misión SAT 1/5: ¡Toca la Mina!',
      body: 'Toca directamente dentro de la bahía del Piso 1 (sobre las máquinas) para minar monedas y completar la Misión 1/5.',
      hint: '¡Toca el Piso 1 iluminado abajo!',
      targetSelector: '[data-tutorial="floor-1"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: Pickaxe,
    },
    {
      id: 'sat_q2_coins',
      title: 'Misión SAT 2/5: Ganar Monedas',
      body: 'Tu mina produce monedas cada segundo y al tocar. Pulsa RECLAMAR cuando la barra de arriba se llene.',
      hint: 'También puedes duplicar el SAT viendo un anuncio.',
      targetSelector: '[data-tutorial="quest-card"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: Coins,
    },
    {
      id: 'sat_q3_upgrade',
      title: 'Misión SAT 3/5: Mejorar Máquinas',
      body: 'Usa el botón verde MEJORAR junto al Piso 1 para subir de nivel y ganar +2 SAT.',
      hint: '¡El Piso 2 cuesta 3,000 y el Piso 5 cuesta millones!',
      targetSelector: '[data-tutorial="upgrade-1"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: ArrowRight,
    },
    {
      id: 'sat_q4_ad',
      title: 'Misión SAT 4/5: Ver 1 Anuncio',
      body: 'Pulsa AD 2X o AD 3X para multiplicar tus ingresos y completar la Misión 4/5 (+2 SAT).',
      hint: '¡Combina 2X y 3X para ganar 6X!',
      targetSelector: '[data-tutorial="ad-boosts"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: PlaySquare,
    },
    {
      id: 'sat_q5_boss',
      title: 'Misión SAT 5/5: Sprint Boss y Metas',
      body: 'La Misión 5/5 pide toques finales para cerrar el ciclo (+2 SAT). Abre Metas para ver los 5 pasos.',
      hint: 'Cada ciclo completado aumenta las recompensas.',
      targetSelector: '[data-tutorial="nav-missions"]',
      preferredPosition: 'top',
      tab: 'mine',
      icon: Trophy,
    },
    {
      id: 'cash_out',
      title: 'Portal de Retiro Real y Labo',
      body: 'Toca SAT · RETIRO arriba para ver tu saldo en EUR y solicitar retiro desde €5.00.',
      hint: '¡Toca el Piso 1 para empezar!',
      targetSelector: '[data-tutorial="cash-out"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: Wallet,
    },
  ],
  de: [
    {
      id: 'welcome',
      title: '5-Schritte-SAT-Tutorial',
      body: 'Verdiene Münzen und SAT, indem du den 5-teiligen SAT-Questzyklus abschließt. Hier erfährst du genau, wo du tippen musst.',
      hint: 'Folge dieser kurzen Tour durch alle 5 SAT-Quests!',
      preferredPosition: 'center',
      tab: 'mine',
      icon: Sparkles,
    },
    {
      id: 'sat_q1_tap',
      title: 'SAT-Quest 1/5: Auf Ebene 1 tippen!',
      body: 'Tippe direkt in das beleuchtete Abteil von Ebene 1 (auf die Maschinen), um Münzen abzubauen und Quest 1/5 abzuschließen.',
      hint: 'Tippe jetzt direkt in Ebene 1 unten!',
      targetSelector: '[data-tutorial="floor-1"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: Pickaxe,
    },
    {
      id: 'sat_q2_coins',
      title: 'SAT-Quest 2/5: Münzen sammeln',
      body: 'Deine Rigs produzieren jede Sekunde Münzen. Tippe oben auf EINFORDERN, sobald der Balken voll ist.',
      hint: 'Mit WERBUNG x2 verdoppelst du jede SAT-Belohnung.',
      targetSelector: '[data-tutorial="quest-card"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: Coins,
    },
    {
      id: 'sat_q3_upgrade',
      title: 'SAT-Quest 3/5: Rigs ausbauen',
      body: 'Tippe auf den grünen AUSBAUEN-Button bei Ebene 1, um Maschinen zu verbessern (+2 SAT).',
      hint: 'Ebene 2 kostet 3.000 und Ebene 5 über 1 Million!',
      targetSelector: '[data-tutorial="upgrade-1"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: ArrowRight,
    },
    {
      id: 'sat_q4_ad',
      title: 'SAT-Quest 4/5: 1 Werbung ansehen',
      body: 'Tippe auf AD 2X oder AD 3X für bis zu 6x Einkommen und Quest 4/5 (+2 SAT).',
      hint: 'Kostenlose Boosts helfen stark bei teureren Ebenen.',
      targetSelector: '[data-tutorial="ad-boosts"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: PlaySquare,
    },
    {
      id: 'sat_q5_boss',
      title: 'SAT-Quest 5/5: Boss-Sprint',
      body: 'Quest 5/5 ist ein schneller Tipp-Sprint für +2 SAT. Öffne Quests unten für die vollständige 5-Schritte-Ansicht.',
      hint: 'Danach startet automatisch der nächste Zyklus!',
      targetSelector: '[data-tutorial="nav-missions"]',
      preferredPosition: 'top',
      tab: 'mine',
      icon: Trophy,
    },
    {
      id: 'cash_out',
      title: 'Auszahlungsportal & Forschungsbaum',
      body: 'Tippe oben auf SAT · AUSZAHLEN für das EUR/Krypto-Portal (ab 5,00 € = 50.000 SAT).',
      hint: 'Viel Erfolg beim Mining!',
      targetSelector: '[data-tutorial="cash-out"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: Wallet,
    },
  ],
  pt: [
    {
      id: 'welcome',
      title: 'Guia das 5 Missões SAT',
      body: 'Siga o ciclo das 5 Missões SAT no banner superior para acumular Moedas e SAT reais.',
      hint: 'Veja exatamente onde tocar e como funciona cada etapa!',
      preferredPosition: 'center',
      tab: 'mine',
      icon: Sparkles,
    },
    {
      id: 'sat_q1_tap',
      title: 'Missão SAT 1/5: Toque no Piso 1!',
      body: 'Toque diretamente dentro da área subterrânea do Piso 1 (nas máquinas) para minerar moedas e avançar na Missão 1/5.',
      hint: 'Toque no Piso 1 destacado abaixo!',
      targetSelector: '[data-tutorial="floor-1"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: Pickaxe,
    },
    {
      id: 'sat_q2_coins',
      title: 'Missão SAT 2/5: Ganhar Moedas',
      body: 'Sua mina gera moedas por segundo e a cada toque. Clique em RESGATAR quando a barra encher.',
      hint: 'Use ANÚNCIO x2 para dobrar o SAT da missão.',
      targetSelector: '[data-tutorial="quest-card"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: Coins,
    },
    {
      id: 'sat_q3_upgrade',
      title: 'Missão SAT 3/5: Melhorar Máquinas',
      body: 'Toque no botão verde MELHORAR no Piso 1 para subir de nível e concluir a Missão 3/5 (+2 SAT).',
      hint: 'O Piso 2 custa 3.000 e o Piso 5 custa mais de 1 milhão!',
      targetSelector: '[data-tutorial="upgrade-1"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: ArrowRight,
    },
    {
      id: 'sat_q4_ad',
      title: 'Missão SAT 4/5: Ver 1 Anúncio',
      body: 'Toque em AD 2X ou AD 3X para multiplicar seus ganhos em até 6x e concluir a Missão 4/5 (+2 SAT).',
      hint: 'Anúncios gratuitos aceleram o progresso.',
      targetSelector: '[data-tutorial="ad-boosts"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: PlaySquare,
    },
    {
      id: 'sat_q5_boss',
      title: 'Missão SAT 5/5: Sprint Final',
      body: 'A Missão 5/5 pede toques rápidos na mina (+2 SAT) e reinicia o ciclo em um nível maior. Abra Metas para ver tudo.',
      hint: 'Você pode rever este guia em Configurações.',
      targetSelector: '[data-tutorial="nav-missions"]',
      preferredPosition: 'top',
      tab: 'mine',
      icon: Trophy,
    },
    {
      id: 'cash_out',
      title: 'Portal de Saque EUR / Cripto',
      body: 'Toque em SAT · SAQUE no topo para solicitar retirada a partir de €5,00 (50.000 SAT).',
      hint: 'Boa mineração!',
      targetSelector: '[data-tutorial="cash-out"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: Wallet,
    },
  ],
};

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
  language?: SupportedLanguage;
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
  language = 'auto',
  onChangeStep,
  onEnsureTab,
  onComplete,
  onSkip,
}) => {
  const resolved = resolveLanguage(language);
  const STEPS = STEPS_BY_LANG[resolved] || STEPS_BY_LANG.en;
  const safeIndex = Math.max(0, Math.min(STEPS.length - 1, stepIndex));
  const step = STEPS[safeIndex];
  const isFirst = safeIndex === 0;
  const isLast = safeIndex === STEPS.length - 1;
  const Icon = step.icon;

  const [targetRect, setTargetRect] = useState<Rect | null>(null);
  const [tapBaseline] = useState(totalTaps);
  const [upgradeBaseline] = useState(totalUpgrades);
  const [questBaseline] = useState(questIndex);

  useEffect(() => {
    onEnsureTab(step.tab);
  }, [step.tab, onEnsureTab]);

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
    const tmr = window.setTimeout(measure, 120);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.clearTimeout(tmr);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [step.targetSelector, safeIndex]);

  const stepActionDone =
    (step.id === 'sat_q1_tap' && totalTaps > tapBaseline) ||
    (step.id === 'sat_q3_upgrade' && totalUpgrades > upgradeBaseline) ||
    (step.id === 'sat_q2_coins' && questIndex > questBaseline);

  const viewportH = typeof window !== 'undefined' ? window.innerHeight : 800;
  let cardPositionClass = 'top-1/2 -translate-y-1/2';
  if (step.preferredPosition === 'top') {
    cardPositionClass = 'top-[74px] sm:top-[84px]';
  } else if (step.preferredPosition === 'bottom') {
    if (targetRect && targetRect.top > viewportH * 0.52) {
      cardPositionClass = 'top-[74px] sm:top-[84px]';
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

      {step.preferredPosition === 'center' && (
        <div className="pointer-events-auto fixed inset-0 bg-black/55" onClick={onSkip} />
      )}

      <div
        className={`pointer-events-auto fixed left-1/2 -translate-x-1/2 ${cardPositionClass} w-[calc(100%-1rem)] max-w-md pixel-panel-gold p-3.5 sm:p-4 shadow-[0_10px_30px_rgba(0,0,0,0.65)] space-y-2.5`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 shrink-0 bg-[#2A1D11] border-2 border-[#120B05] shadow-[inset_0_0_0_1px_#F2B738] flex items-center justify-center">
              <Icon className="w-4 h-4 text-[#FFE066]" />
            </div>
            <div className="min-w-0">
              <div className="text-[9px] font-pixel text-[#FFE29A] tracking-wider leading-none">
                SAT GUIDE · {safeIndex + 1}/{STEPS.length}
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
          {stepActionDone ? '✓ Nice! Tap NEXT to continue.' : step.hint}
        </div>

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
