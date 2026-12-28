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

export const TUTORIAL_STORAGE_KEY = 'crypto_empire_tutorial_done_v3';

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
      id: 'tap_mine',
      title: '1. Tap Floor 1 to Mine',
      body: 'Tap directly inside the sunlit Floor 1 mining bay (on the miner & rigs — NOT the sky). Every tap earns Coins immediately.',
      hint: 'Tap inside the glowing Floor 1 bay below right now!',
      targetSelector: '[data-tutorial="floor-1"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: Pickaxe,
    },
    {
      id: 'sat_quest',
      title: '2. Follow the 8-Step SAT Quest',
      body: 'This top bar tracks your active SAT Quest (8 varied steps: Tap, Coins, Upgrade, Trade, Lab, Crew, Ad, Boss). Use GO → to jump straight there!',
      hint: 'Clear all 8 steps for +14 SAT (+28 SAT with AD x2).',
      targetSelector: '[data-tutorial="quest-card"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: Coins,
    },
    {
      id: 'upgrade_bay',
      title: '3. Upgrade Rigs for More Coins/s',
      body: 'Tap the green UPGRADE button beside Floor 1 to raise its Coins/s automatically, even while you do nothing.',
      hint: 'Bay #2 unlocks at 3,000 Coins, Bay #5 at 1.25M!',
      targetSelector: '[data-tutorial="upgrade-1"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: ArrowRight,
    },
    {
      id: 'trade_tab',
      title: '4. Trade = Sell Crypto for Coins',
      body: 'Your rigs mine BTC/ETH/DOGE in the background. Open Trade to SELL them for a big Coin burst (green dot = ready to sell!).',
      hint: 'One tap on SELL ALL turns all mined crypto into Coins.',
      targetSelector: '[data-tutorial="nav-upgrades"]',
      preferredPosition: 'top',
      tab: 'mine',
      icon: Flame,
    },
    {
      id: 'lab_tab',
      title: '5. Lab = Permanent +% Power',
      body: 'Open Lab to unlock Tech Tree nodes that permanently boost Coins/s, Tap Power, Crypto rate & Offline earnings. Every node shows its exact +% effect!',
      hint: 'Green dot on Lab = a research boost is ready to buy.',
      targetSelector: '[data-tutorial="nav-research"]',
      preferredPosition: 'top',
      tab: 'mine',
      icon: Sparkles,
    },
    {
      id: 'crew_tab',
      title: '6. Crew = Hire Managers',
      body: 'Open Crew to recruit workers and assign them to floors for huge multipliers, plus Prestige resets once you reach 1.25M lifetime Coins.',
      hint: 'Workers stay forever even after Prestige!',
      targetSelector: '[data-tutorial="nav-empire"]',
      preferredPosition: 'top',
      tab: 'mine',
      icon: PlaySquare,
    },
    {
      id: 'goals_tab',
      title: '7. Goals = Full 8-Step Roadmap',
      body: 'Open Goals anytime to view all 8 SAT Quest steps, tap any step to jump directly to its tab, and claim bonus Missions for Gems.',
      hint: 'Red badge shows Missions ready to claim right now!',
      targetSelector: '[data-tutorial="nav-missions"]',
      preferredPosition: 'top',
      tab: 'mine',
      icon: Trophy,
    },
    {
      id: 'cash_out',
      title: '8. Withdraw Real SAT',
      body: 'Tap SAT · CASH at the top to see your EUR balance and withdraw from €5.00 (50,000 SAT). Enjoy the music & happy mining!',
      hint: 'Tap PLAY! to start building your Crypto Empire.',
      targetSelector: '[data-tutorial="cash-out"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: Wallet,
    },
  ],
  fr: [
    {
      id: 'tap_mine',
      title: '1. Tape l’Étage 1 pour Miner',
      body: 'Tape directement dans la zone souterraine de l’Étage 1 (sur le mineur et les machines). Chaque tap donne des Pièces instantanément.',
      hint: 'Essaie de taper l’Étage 1 encadré ci-dessous !',
      targetSelector: '[data-tutorial="floor-1"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: Pickaxe,
    },
    {
      id: 'sat_quest',
      title: '2. Cycle des 8 Quêtes SAT',
      body: 'Cette barre suit ta Quête SAT active (8 étapes : Tap, Pièces, Améliorer, Échange, Labo, Équipe, Pub, Sprint). Clique GO → pour y aller !',
      hint: 'Un cycle complet rapporte +14 SAT (+28 SAT avec PUB x2).',
      targetSelector: '[data-tutorial="quest-card"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: Coins,
    },
    {
      id: 'upgrade_bay',
      title: '3. Améliorer tes Machines',
      body: 'Appuie sur le bouton vert AMÉLIORER à côté de l’Étage 1 pour augmenter tes Pièces/sec automatiquement.',
      hint: 'L’Étage 2 coûte 3 000 pièces et l’Étage 5 coûte 1,25 M !',
      targetSelector: '[data-tutorial="upgrade-1"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: ArrowRight,
    },
    {
      id: 'trade_tab',
      title: '4. Échange = Vendre ta Crypto',
      body: 'Tes machines minent de la crypto (BTC, ETH…) en continu. L’onglet Échange la convertit en GROS bonus de Pièces (point vert = prêt !).',
      hint: 'Le bouton TOUT VENDRE encaisse tout en un seul tap.',
      targetSelector: '[data-tutorial="nav-upgrades"]',
      preferredPosition: 'top',
      tab: 'mine',
      icon: Flame,
    },
    {
      id: 'lab_tab',
      title: '5. Labo = Bonus +% Permanents',
      body: 'Le Labo est un arbre de technologies qui booste définitivement tes Pièces/s, tes Taps, ta Crypto et tes gains hors-ligne. Chaque case affiche son bonus !',
      hint: 'Point vert sur Labo = une recherche prête à lancer.',
      targetSelector: '[data-tutorial="nav-research"]',
      preferredPosition: 'top',
      tab: 'mine',
      icon: Sparkles,
    },
    {
      id: 'crew_tab',
      title: '6. Équipe = Recruter des Managers',
      body: 'Recrute des ouvriers dans Équipe et assigne-les aux étages pour multiplier leur production. Ils restent même après Prestige !',
      hint: 'Utile aussi pour valider la quête Équipe du cycle SAT.',
      targetSelector: '[data-tutorial="nav-empire"]',
      preferredPosition: 'top',
      tab: 'mine',
      icon: PlaySquare,
    },
    {
      id: 'goals_tab',
      title: '7. Quêtes = Plan des 8 Étapes',
      body: 'Ouvre Quêtes pour voir les 8 étapes SAT, cliquer sur n’importe quelle étape pour y aller directement, et réclamer des Gemmes.',
      hint: 'Le badge rouge indique des récompenses prêtes !',
      targetSelector: '[data-tutorial="nav-missions"]',
      preferredPosition: 'top',
      tab: 'mine',
      icon: Trophy,
    },
    {
      id: 'cash_out',
      title: '8. Retirer tes SAT Réels',
      body: 'Appuie sur SAT · RETRAIT en haut pour voir ton solde en € et retirer dès 5,00 € (50 000 SAT). Bon jeu !',
      hint: 'Appuie sur JOUER pour lancer ton empire.',
      targetSelector: '[data-tutorial="cash-out"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: Wallet,
    },
  ],
  es: [
    {
      id: 'tap_mine',
      title: '1. Toca el Piso 1 para Minar',
      body: 'Toca directamente dentro del Piso 1 (sobre el minero y las máquinas) para ganar Monedas al instante.',
      hint: '¡Toca el Piso 1 iluminado abajo!',
      targetSelector: '[data-tutorial="floor-1"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: Pickaxe,
    },
    {
      id: 'sat_quest',
      title: '2. Ciclo de 8 Misiones SAT',
      body: 'Esta barra muestra tu misión SAT activa (Tap, Monedas, Mejorar, Cambio, Labo, Equipo, Anuncio, Sprint). ¡Pulsa GO → para ir directo!',
      hint: 'Completa las 8 etapas para +14 SAT (+28 SAT con AD x2).',
      targetSelector: '[data-tutorial="quest-card"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: Coins,
    },
    {
      id: 'upgrade_bay',
      title: '3. Mejorar Máquinas',
      body: 'Usa el botón verde MEJORAR del Piso 1 para aumentar tus Monedas/s automáticas.',
      hint: '¡Piso 2: 3,000 monedas · Piso 5: 1.25M!',
      targetSelector: '[data-tutorial="upgrade-1"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: ArrowRight,
    },
    {
      id: 'trade_tab',
      title: '4. Cambio = Vender Cripto',
      body: 'Tus equipos minan cripto en segundo plano. En Cambio la conviertes en Monedas (punto verde = listo para vender).',
      hint: 'Pulsa VENDER TODO para cobrar al instante.',
      targetSelector: '[data-tutorial="nav-upgrades"]',
      preferredPosition: 'top',
      tab: 'mine',
      icon: Flame,
    },
    {
      id: 'lab_tab',
      title: '5. Labo = Bonus +% Permanentes',
      body: 'Desbloquea nodos del árbol tecnológico para subir Monedas/s, Tap, Cripto y ganancias offline. ¡Cada nodo muestra su efecto!',
      hint: 'Punto verde = mejora disponible ahora.',
      targetSelector: '[data-tutorial="nav-research"]',
      preferredPosition: 'top',
      tab: 'mine',
      icon: Sparkles,
    },
    {
      id: 'crew_tab',
      title: '6. Equipo = Contratar Personal',
      body: 'Contrata trabajadores en Equipo y asígnalos a tus pisos para multiplicar ingresos. ¡No se pierden con Prestige!',
      hint: 'También avanza la misión de Equipo del ciclo SAT.',
      targetSelector: '[data-tutorial="nav-empire"]',
      preferredPosition: 'top',
      tab: 'mine',
      icon: PlaySquare,
    },
    {
      id: 'goals_tab',
      title: '7. Metas = Mapa de 8 Pasos',
      body: 'Abre Metas para ver las 8 misiones SAT, tocar cualquiera para ir directo y reclamar Gemas.',
      hint: 'El número rojo indica premios listos.',
      targetSelector: '[data-tutorial="nav-missions"]',
      preferredPosition: 'top',
      tab: 'mine',
      icon: Trophy,
    },
    {
      id: 'cash_out',
      title: '8. Retirar SAT Reales',
      body: 'Toca SAT · RETIRO arriba para ver tu saldo en EUR y retirar desde €5.00 (50,000 SAT).',
      hint: '¡Pulsa JUGAR para empezar!',
      targetSelector: '[data-tutorial="cash-out"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: Wallet,
    },
  ],
  de: [
    {
      id: 'tap_mine',
      title: '1. Ebene 1 antippen',
      body: 'Tippe direkt in Ebene 1 (auf Miner & Rigs), um sofort Münzen abzubauen.',
      hint: 'Tippe jetzt in Ebene 1 unten!',
      targetSelector: '[data-tutorial="floor-1"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: Pickaxe,
    },
    {
      id: 'sat_quest',
      title: '2. 8-Schritte-SAT-Zyklus',
      body: 'Die obere Leiste zeigt deine aktive SAT-Quest (Tipp, Münzen, Ausbau, Handel, Labor, Team, Werbung, Sprint). Nutze GO → zum direkten Sprung!',
      hint: '8 Schritte geben +14 SAT (+28 SAT mit AD x2).',
      targetSelector: '[data-tutorial="quest-card"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: Coins,
    },
    {
      id: 'upgrade_bay',
      title: '3. Rigs ausbauen',
      body: 'Tippe auf AUSBAUEN bei Ebene 1 für mehr Münzen pro Sekunde.',
      hint: 'Ebene 2 kostet 3.000 · Ebene 5: 1,25 Mio.!',
      targetSelector: '[data-tutorial="upgrade-1"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: ArrowRight,
    },
    {
      id: 'trade_tab',
      title: '4. Handel = Krypto verkaufen',
      body: 'Deine Rigs schürfen Krypto. Im Handel tauschst du sie gegen viele Münzen (grüner Punkt = bereit!).',
      hint: 'Mit ALLES VERKAUFEN casht du sofort alles aus.',
      targetSelector: '[data-tutorial="nav-upgrades"]',
      preferredPosition: 'top',
      tab: 'mine',
      icon: Flame,
    },
    {
      id: 'lab_tab',
      title: '5. Labor = Dauerhafte +% Boni',
      body: 'Der Forschungsbaum steigert Münzen/s, Tippkraft, Krypto & Offline-Gewinne dauerhaft. Jeder Knoten zeigt seinen exakten Effekt!',
      hint: 'Grüner Punkt = Forschung startbereit.',
      targetSelector: '[data-tutorial="nav-research"]',
      preferredPosition: 'top',
      tab: 'mine',
      icon: Sparkles,
    },
    {
      id: 'crew_tab',
      title: '6. Team = Manager einstellen',
      body: 'Stelle im Team Arbeiter ein und weise sie Ebenen zu für starke Multiplikatoren.',
      hint: 'Arbeiter bleiben sogar nach Prestige erhalten!',
      targetSelector: '[data-tutorial="nav-empire"]',
      preferredPosition: 'top',
      tab: 'mine',
      icon: PlaySquare,
    },
    {
      id: 'goals_tab',
      title: '7. Quests = 8-Schritte-Plan',
      body: 'Öffne Quests für alle 8 SAT-Schritte, tippe eine Stufe an zum Springen und hole dir Edelsteine.',
      hint: 'Rote Zahl = Belohnungen abholbereit!',
      targetSelector: '[data-tutorial="nav-missions"]',
      preferredPosition: 'top',
      tab: 'mine',
      icon: Trophy,
    },
    {
      id: 'cash_out',
      title: '8. Echte SAT auszahlen',
      body: 'Tippe oben auf SAT · AUSZAHLEN für das Auszahlungsportal ab 5,00 € (50.000 SAT).',
      hint: 'Viel Spaß beim Mining!',
      targetSelector: '[data-tutorial="cash-out"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: Wallet,
    },
  ],
  pt: [
    {
      id: 'tap_mine',
      title: '1. Toque no Piso 1',
      body: 'Toque diretamente dentro do Piso 1 (nas máquinas) para minerar Moedas na hora.',
      hint: 'Toque no Piso 1 destacado abaixo!',
      targetSelector: '[data-tutorial="floor-1"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: Pickaxe,
    },
    {
      id: 'sat_quest',
      title: '2. Ciclo de 8 Missões SAT',
      body: 'A barra superior mostra sua Missão SAT atual (Toque, Moedas, Melhoria, Troca, Lab, Equipe, Anúncio, Sprint). Use GO → para ir direto!',
      hint: 'Complete as 8 etapas para +14 SAT (+28 SAT com AD x2).',
      targetSelector: '[data-tutorial="quest-card"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: Coins,
    },
    {
      id: 'upgrade_bay',
      title: '3. Melhorar Máquinas',
      body: 'Toque em MELHORAR ao lado do Piso 1 para ganhar mais Moedas por segundo.',
      hint: 'Piso 2 custa 3.000 · Piso 5 custa 1,25M!',
      targetSelector: '[data-tutorial="upgrade-1"]',
      preferredPosition: 'bottom',
      tab: 'mine',
      icon: ArrowRight,
    },
    {
      id: 'trade_tab',
      title: '4. Troca = Vender Cripto',
      body: 'Suas máquinas mineram cripto automaticamente. Em Troca você vende tudo por Moedas (ponto verde = pronto!).',
      hint: 'Use VENDER TUDO para receber tudo de uma vez.',
      targetSelector: '[data-tutorial="nav-upgrades"]',
      preferredPosition: 'top',
      tab: 'mine',
      icon: Flame,
    },
    {
      id: 'lab_tab',
      title: '5. Lab = Bônus +% Permanentes',
      body: 'Desbloqueie tecnologias para aumentar Moedas/s, Toques, Cripto e ganhos offline para sempre. Cada item mostra seu efeito!',
      hint: 'Ponto verde = pesquisa pronta para iniciar.',
      targetSelector: '[data-tutorial="nav-research"]',
      preferredPosition: 'top',
      tab: 'mine',
      icon: Sparkles,
    },
    {
      id: 'crew_tab',
      title: '6. Equipe = Contratar Gerentes',
      body: 'Contrate trabalhadores em Equipe e coloque-os nos pisos para multiplicar os ganhos.',
      hint: 'Eles continuam com você mesmo após Prestige!',
      targetSelector: '[data-tutorial="nav-empire"]',
      preferredPosition: 'top',
      tab: 'mine',
      icon: PlaySquare,
    },
    {
      id: 'goals_tab',
      title: '7. Metas = Mapa de 8 Etapas',
      body: 'Abra Metas para ver todas as 8 Missões SAT, tocar em qualquer uma para ir direto e resgatar Gemas.',
      hint: 'O selo vermelho indica prêmios prontos!',
      targetSelector: '[data-tutorial="nav-missions"]',
      preferredPosition: 'top',
      tab: 'mine',
      icon: Trophy,
    },
    {
      id: 'cash_out',
      title: '8. Sacar SAT Reais',
      body: 'Toque em SAT · SAQUE no topo para retirar a partir de €5,00 (50.000 SAT).',
      hint: 'Bom jogo e boa mineração!',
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
    (step.id === 'tap_mine' && totalTaps > tapBaseline) ||
    (step.id === 'upgrade_bay' && totalUpgrades > upgradeBaseline) ||
    (step.id === 'sat_quest' && questIndex > questBaseline);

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
