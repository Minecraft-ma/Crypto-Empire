import { resolveLanguage, type SupportedLanguage } from './i18n';

export interface ChangelogEntry {
  version: string;
  date: string;
  tag: 'NEW' | 'AUDIO' | 'FIX' | 'CLOUD';
  title: Record<'fr' | 'en', string>;
  items: Record<'fr' | 'en', string[]>;
}

export const CHANGELOG_ENTRIES: ChangelogEntry[] = [
  {
    version: '1.2.0',
    date: '2026-12-29',
    tag: 'NEW',
    title: {
      fr: 'Nouveau GUI Arcade, Data Centers, Musique 16-bits & Pseudo',
      en: 'New Arcade GUI, Data Centers, 16-bit Music & Custom Name',
    },
    items: {
      fr: [
        'Refonte complète de l’interface arcade : barre supérieure avec encart CASH OUT! lumineux, carte Mission arrondie, boosts AD brillants, onglet actif surélevé et boutique violet royal.',
        'Fonds géométriques propres (diamants et reflets métallisés) sans motif qui dépasse des bordures.',
        'Interface de la mine épurée : compteurs TAP/BAYS et bouton Statistiques en double retirés, Classement déplacé à gauche.',
        'Modèles de Data Centers améliorés et nouveaux NPC animés qui patrouillent et inspectent les serveurs.',
        'Bande-son 16-bits entièrement recomposée (16 mesures, sections A/B, accords maj7/m7, swing, basse syncopée, écho doux et fills de batterie).',
        'Pseudo personnalisé directement modifiable dans le Classement mondial (prioritaire sur le nom Google et synchronisé avec Firebase).',
      ],
      en: [
        'Full glossy arcade GUI overhaul: top bar with glowing CASH OUT! plaque, rounded Mission card, lime AD boosts, elevated active dock tab, and royal-purple shop.',
        'Clean geometric diamond-weave & metallic backgrounds with no overflowing or clipped symbols.',
        'Decluttered mine HUD: removed TAP/BAYS counters and duplicate Stats button, moved Leaderboard to the left.',
        'Upgraded Data Center server models and articulated patrolling NPCs with inspection animations.',
        'Fully recomposed 16-bar 16-bit soundtrack (A/B sections, maj7/m7 harmony, swing groove, syncopated bass, soft echo & drum fills).',
        'Custom leaderboard username editor inside Global Leaderboard (takes priority over Google name and syncs via Firebase).',
      ],
    },
  },
  {
    version: '1.1.0',
    date: '2026-12-28',
    tag: 'AUDIO',
    title: {
      fr: 'Musique 8-bits / 16-bits, Pubs corrigées & Changelog',
      en: '8-bit / 16-bit Chiptune Music, Ad Fix & Changelog',
    },
    items: {
      fr: [
        'Nouvelle bande-son chiptune 8-bits / 16-bits (mélodie square, basse triangle, arpèges & batterie rétro).',
        'Nouveaux bruitages arcade 8-bits pour les clics, upgrades, coffres, quêtes SAT et prestiges.',
        'La musique se coupe automatiquement dès que tu quittes l’application (sans la fermer en forcé) et reprend au retour.',
        'Finies les pubs surprises en changeant d’onglet (Mine / Échange / Labo / Quêtes / Équipe / Boutique).',
        'Nouvel écran Nouveautés (Changelog) directement accessible dans les Paramètres.',
      ],
      en: [
        'Brand-new 8-bit / 16-bit chiptune soundtrack (square lead, triangle bass, sparkles & retro noise drums).',
        'Crisp 8-bit arcade SFX for taps, upgrades, floor unlocks, SAT claims, and prestige.',
        'Music automatically pauses when leaving/backgrounding the app and resumes cleanly on return.',
        'Removed unexpected interstitial ads when switching tabs (Mine / Trade / Lab / Goals / Crew / Shop).',
        'Added a built-in Changelog viewer right inside Settings.',
      ],
    },
  },
  {
    version: '1.0.12',
    date: '2026-12-28',
    tag: 'CLOUD',
    title: {
      fr: 'Google Sign-In Natif Android & Auto-Mise à Jour GitHub',
      en: 'Native Android Google Sign-In & GitHub Auto-Update',
    },
    items: {
      fr: [
        'Connexion Google 100 % native sur Android (plus aucun lien AI Studio ni redirection navigateur).',
        'Protection anti-effacement Firebase : une mise à jour ne peut plus écraser une sauvegarde plus avancée.',
        'Double sauvegarde automatique (Cloud + locale) avant chaque mise à jour + bouton Importer (.json).',
        'Support du keystore de signature permanent via GitHub Secrets pour garder la même signature et le même SHA-1.',
        'Vérificateur de mise à jour repensé avec état en direct, notes de version et horodatage.',
      ],
      en: [
        '100% native Google Sign-In on Android (zero AI Studio links or browser redirects).',
        'Firebase anti-wipe guard: updates can never overwrite a higher-progress cloud save.',
        'Automatic pre-update Cloud + local backup plus manual JSON Import button.',
        'Persistent signing keystore support in GitHub Actions for seamless updates & fixed SHA-1.',
        'Upgraded inline update checker with live progress, release notes & timestamp.',
      ],
    },
  },
  {
    version: '1.0.11',
    date: '2026-12-27',
    tag: 'NEW',
    title: {
      fr: 'Difficulté progressive des Quêtes SAT & Nouveau Logo',
      en: 'Progressive SAT Quest Scaling & New Pixel Logo',
    },
    items: {
      fr: [
        'Les 8 quêtes du cycle SAT deviennent progressivement plus exigeantes selon les cycles, étages et prestiges.',
        'Nouveau logo pixel-art haute résolution pour l’application, la PWA et les icônes Android.',
        'Traduction automatique améliorée (FR, EN, ES, DE, PT).',
      ],
      en: [
        'All 8 SAT cycle quests now scale harder across completed cycles, unlocked floors, and prestiges.',
        'New high-resolution pixel-art logo applied to the app, PWA manifest, and Android launcher icons.',
        'Improved auto-translation across FR, EN, ES, DE, and PT.',
      ],
    },
  },
  {
    version: '1.0.10',
    date: '2026-12-26',
    tag: 'FIX',
    title: {
      fr: 'Interface Échange, Labo, Quêtes & Tutoriel v3',
      en: 'Trade, Lab, Quests Clarity & Tutorial v3',
    },
    items: {
      fr: [
        'Explications visuelles dans Échange, Labo et Quêtes + bouton Tout Vendre pour la crypto.',
        'Indicateurs lumineux PRÊT sur la barre de navigation du bas.',
        'Nouveau tutoriel guidé en 8 étapes.',
      ],
      en: [
        'Clear visual guides in Trade, Lab & Quests plus one-tap Sell All crypto button.',
        'READY indicator dots on the bottom navigation dock.',
        'Updated 8-step interactive tutorial.',
      ],
    },
  },
];

export function getLocalizedChangelog(langPref?: SupportedLanguage) {
  const resolved = resolveLanguage(langPref);
  const key: 'fr' | 'en' = resolved === 'fr' ? 'fr' : 'en';
  return CHANGELOG_ENTRIES.map((entry) => ({
    version: entry.version,
    date: entry.date,
    tag: entry.tag,
    title: entry.title[key],
    items: entry.items[key],
  }));
}
