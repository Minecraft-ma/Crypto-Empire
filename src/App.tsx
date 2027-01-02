import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  browserPopupRedirectResolver,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
  type UserCredential,
} from 'firebase/auth';
import {
  canShowInterstitial,
  recordInterstitialShown,
  setNativeBannerVisible,
  subscribeNativeBannerHeight,
  type AdRewardPlacement,
} from './game/admob';
import { soundEngine } from './game/audio';
import {
  backupCloudSave,
  classifyFirestoreError,
  createCloudWithdrawalRequest,
  ensureUserProfile,
  fetchUserWithdrawals,
  loadCloudSave,
  loadCloudSaveWithMeta,
  saveToCloud,
  syncLeaderboardEntry,
  updateUserProfileDisplayName,
  type CloudWithdrawalDoc,
} from './game/cloudRepository';
import { resolveLeaderboardName, validateUsername } from './game/username';
import { MISSIONS, RESEARCH_NODES, WORKERS } from './game/data';
import {
  advanceSimulation,
  applyManualTap,
  applyOfflineEarnings,
  applyShopOffer,
  assignWorkerToFloor,
  buyPrestigeUpgrade,
  calculateOfflineEarnings,
  calculatePrestigeTokensEarned,
  canStartResearch,
  claimActiveQuest,
  claimMission,
  finishResearchInstantly,
  getMissionProgress,
  grantAdMobReward,
  levelUpWorker,
  mergePreservedAccountData,
  MIN_OFFLINE_SEC_FOR_MODAL,
  performPrestigeReset,
  promoteWorker,
  recruitWorker,
  requestSatWithdrawal,
  SAVE_VERSION,
  shouldPreferCloudSave,
  startResearch,
  unlockFloor,
  upgradeFloor,
} from './game/engine';
import { formatNumber } from './game/format';
import { gameRepository } from './game/repository';
import type { GameState, NavTab, OfflineEarningsReport, RuntimeConfig } from './game/types';
import { auth, googleProvider } from './lib/firebase';
import { BottomNavDock } from './components/BottomNavDock';
import { EmpireView, type EmpireSubTab } from './components/EmpireView';
import { LeaderboardModal } from './components/LeaderboardModal';
import { MineView } from './components/MineView';
import { MissionsView } from './components/MissionsView';
import {
  AdMobModal,
  CashOutModal,
  ChangelogModal,
  OfflineEarningsModal,
  SettingsModal,
  StatsModal,
  UpdateAvailableModal,
} from './components/Modals';
import { ResearchView } from './components/ResearchView';
import { ShopView } from './components/ShopView';
import { TitleScreen } from './components/TitleScreen';
import { TopResourceBar } from './components/TopResourceBar';
import { TUTORIAL_STORAGE_KEY, TutorialOverlay } from './components/TutorialOverlay';
import {
  checkForApkUpdate,
  getInstalledAppVersion,
  isNativeAndroidUpdaterAvailable,
  launchApkUpdateDownload,
  triggerWebPwaUpdateCheck,
  type ApkUpdateInfo,
  type UpdateCheckState,
} from './game/updater';

interface PendingAd {
  mode: 'rewarded' | 'interstitial';
  placement?: AdRewardPlacement;
  missionId?: string;
}

declare global {
  interface Window {
    AndroidNativeAuth?: {
      isAvailable?: () => boolean;
      isNativeGoogleSignInAvailable?: () => boolean;
      startNativeGoogleSignIn?: () => void;
      signOutNative?: () => void;
      openBrowserSignIn?: (authUrl: string) => void;
      consumePendingToken?: () => void;
    };
    __onNativeGoogleAuth?: (idToken: string, accessToken: string) => Promise<boolean> | void;
    __onNativeGoogleAuthError?: (code: number, message: string) => void;
  }
}

const DEFAULT_ANDROID_AUTH_WEB_ORIGIN = (
  (import.meta.env.VITE_ANDROID_AUTH_URL as string | undefined)?.trim() ||
  'https://crypto-empire-1.ai.studio'
).replace(/\/+$/, '');

function getAndroidAuthUrl(): string {
  if (typeof window !== 'undefined') {
    try {
      const parsed = new URL(window.location.href);
      const host = parsed.hostname.toLowerCase();
      const isLocalOrNative =
        parsed.protocol !== 'https:' ||
        host === 'localhost' ||
        host === '127.0.0.1' ||
        host === '0.0.0.0' ||
        host.endsWith('.local');
      if (!isLocalOrNative) {
        return `${parsed.origin}/?android_auth=1`;
      }
    } catch {
      // Fallback to hosted origin below
    }
  }
  return `${DEFAULT_ANDROID_AUTH_WEB_ORIGIN}/?android_auth=1`;
}

function buildNativeAuthDeepLinks(res: UserCredential): { schemeLink: string; intentLink: string } | null {
  const cred = GoogleAuthProvider.credentialFromResult(res);
  const idToken = cred?.idToken || '';
  const accessToken = cred?.accessToken || '';
  if (!idToken && !accessToken) return null;
  const query = `id_token=${encodeURIComponent(idToken)}&access_token=${encodeURIComponent(accessToken)}`;
  return {
    schemeLink: `com.cryptoempire.tycoon://auth?${query}`,
    intentLink: `intent://auth?${query}#Intent;scheme=com.cryptoempire.tycoon;package=com.cryptoempire.tycoon;end`,
  };
}

function getAuthErrorCode(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    return String((err as { code?: unknown }).code || '');
  }
  return '';
}

const AndroidOAuthHandoff: React.FC = () => {
  const [status, setStatus] = useState<'idle' | 'working' | 'done' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deepLinks, setDeepLinks] = useState<{ schemeLink: string; intentLink: string } | null>(null);

  const finishWithResult = useCallback((res: UserCredential) => {
    const links = buildNativeAuthDeepLinks(res);
    if (!links) {
      setStatus('error');
      setErrorMsg('Google n’a renvoyé aucun jeton de connexion. Réessaie.');
      return;
    }
    setDeepLinks(links);
    setStatus('done');
    const isAndroidUa = /android/i.test(navigator.userAgent || '');
    window.location.href = isAndroidUa ? links.intentLink : links.schemeLink;
  }, []);

  useEffect(() => {
    let active = true;
    void getRedirectResult(auth)
      .then((res) => {
        if (active && res) {
          finishWithResult(res);
        }
      })
      .catch((err: unknown) => {
        if (!active) return;
        const code = getAuthErrorCode(err);
        setStatus('error');
        setErrorMsg(
          code
            ? `Erreur Firebase (${code}) : ${err instanceof Error ? err.message : 'Échec de connexion'}`
            : err instanceof Error
            ? err.message
            : 'Redirect sign-in failed'
        );
      });
    return () => {
      active = false;
    };
  }, [finishWithResult]);

  const startGoogle = async () => {
    setStatus('working');
    setErrorMsg(null);
    try {
      const res = await signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
      finishWithResult(res);
    } catch (err: unknown) {
      const code = getAuthErrorCode(err);
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment' ||
        code === 'auth/web-storage-unsupported'
      ) {
        try {
          await signInWithRedirect(auth, googleProvider, browserPopupRedirectResolver);
          return;
        } catch (redirectErr: unknown) {
          const rCode = getAuthErrorCode(redirectErr);
          setStatus('error');
          setErrorMsg(
            rCode
              ? `Erreur redirection (${rCode})`
              : redirectErr instanceof Error
              ? redirectErr.message
              : 'Redirect failed'
          );
          return;
        }
      }
      setStatus('error');
      setErrorMsg(
        code
          ? `Erreur Firebase (${code}) : ${err instanceof Error ? err.message : 'Connexion annulée'}`
          : err instanceof Error
          ? err.message
          : 'Google sign-in failed'
      );
    }
  };

  return (
    <div className="w-full h-full bg-[#0B1220] text-[#F1F5F9] flex items-center justify-center p-5 font-sans">
      <div className="w-full max-w-sm rounded-xl bg-[#0F172A] border border-[#1E293B] p-6 space-y-4 shadow-2xl text-center">
        <h1 className="text-lg font-bold text-white">Crypto Empire — Google Cloud</h1>
        <p className="text-xs text-slate-300 leading-relaxed">
          Connecte-toi avec Google pour synchroniser ta sauvegarde Firebase Cloud sur ton téléphone Android.
        </p>

        {deepLinks ? (
          <div className="space-y-3">
            <div className="text-xs text-emerald-400 font-medium">
              Connexion vérifiée ! Retour vers Crypto Empire...
            </div>
            <a
              href={deepLinks.intentLink}
              className="block w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold"
            >
              Ouvrir l’application Crypto Empire
            </a>
            <a
              href={deepLinks.schemeLink}
              className="block w-full py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-medium"
            >
              Lien de secours (si le bouton ne s’ouvre pas)
            </a>
          </div>
        ) : (
          <button
            type="button"
            disabled={status === 'working'}
            onClick={() => void startGoogle()}
            className="w-full h-10 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold"
          >
            {status === 'working' ? 'Connexion à Google...' : 'Continuer avec Google'}
          </button>
        )}

        {errorMsg && (
          <div className="text-xs text-rose-400 bg-rose-950/50 border border-rose-900 rounded p-2 break-words">
            {errorMsg}
          </div>
        )}
      </div>
    </div>
  );
};

export default function App() {
  const isAndroidAuthMode = useMemo(() => {
    try {
      return new URLSearchParams(window.location.search).get('android_auth') === '1';
    } catch {
      return false;
    }
  }, []);

  const initialLoad = useMemo(() => gameRepository.load(), []);
  const autostart = useMemo(() => {
    try {
      return new URLSearchParams(window.location.search).get('autostart') === '1';
    } catch {
      return false;
    }
  }, []);

  const [screen, setScreen] = useState<'title' | 'playing'>(autostart ? 'playing' : 'title');
  const [state, setState] = useState<GameState>(initialLoad.state);
  const [activeTab, setActiveTab] = useState<NavTab>('mine');
  const [empireSubTab, setEmpireSubTab] = useState<EmpireSubTab>('workers');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [pulseCounters, setPulseCounters] = useState<Record<number, number>>({});

  const [showSettings, setShowSettings] = useState(false);
  const [showChangelog, setShowChangelog] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [showCashOut, setShowCashOut] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showTutorial, setShowTutorial] = useState<boolean>(() => {
    try {
      return localStorage.getItem(TUTORIAL_STORAGE_KEY) !== '1';
    } catch {
      return false;
    }
  });
  const [tutorialStep, setTutorialStep] = useState(0);
  const [apkUpdate, setApkUpdate] = useState<ApkUpdateInfo | null>(null);
  const [isBackingUpForUpdate, setIsBackingUpForUpdate] = useState(false);
  const [updateCheckState, setUpdateCheckState] = useState<UpdateCheckState>({
    status: 'idle',
    checkedAtMs: null,
    message: null,
    updateInfo: null,
  });
  const [user, setUser] = useState<User | null>(null);
  const [cloudStatus, setCloudStatus] = useState<string>('CONNECTING...');
  const [cloudWithdrawals, setCloudWithdrawals] = useState<CloudWithdrawalDoc[]>([]);
  const [runtimeConfig, setRuntimeConfig] = useState<RuntimeConfig | null>(null);
  const [offlineReport, setOfflineReport] = useState<OfflineEarningsReport | null>(() => {
    if (!initialLoad.restoredFromSave) return null;
    const report = calculateOfflineEarnings(initialLoad.state, Date.now());
    if (report.wasClockAnomaly || (report.elapsedSec >= MIN_OFFLINE_SEC_FOR_MODAL && report.totalEarnings > 0)) {
      return report;
    }
    return null;
  });
  const [pendingAd, setPendingAd] = useState<PendingAd | null>(null);
  const [sessionInterstitials, setSessionInterstitials] = useState(0);
  const [nativeBannerHeight, setNativeBannerHeight] = useState(0);
  const [toast, setToast] = useState<string | null>(
    initialLoad.wipedForUpdate
      ? 'Mise à jour : progression réinitialisée (SAT & pseudo conservés)'
      : initialLoad.tamperWarning
      ? initialLoad.tamperWarning
      : null
  );

  const stateRef = useRef(state);
  stateRef.current = state;
  const userRef = useRef<User | null>(null);
  userRef.current = user;
  const lastCloudSyncRef = useRef<number>(0);

  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  useEffect(() => {
    if (!initialLoad.wipedForUpdate) return;
    const t = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(t);
  }, [initialLoad.wipedForUpdate]);

  const adOverlayBlockedRef = useRef(false);
  adOverlayBlockedRef.current =
    showTutorial ||
    Boolean(pendingAd) ||
    Boolean(offlineReport) ||
    showCashOut ||
    showSettings ||
    showChangelog ||
    showStats ||
    showLeaderboard;
  const sessionInterstitialsRef = useRef(sessionInterstitials);
  sessionInterstitialsRef.current = sessionInterstitials;

  const maybeShowAdBreak = useCallback(
    (targetState: GameState) => {
      if (adOverlayBlockedRef.current) return false;
      const now = Date.now();
      if (!canShowInterstitial(targetState, now, sessionInterstitialsRef.current)) {
        return false;
      }
      showToast('Short ad break...');
      setPendingAd({ mode: 'interstitial' });
      return true;
    },
    [showToast]
  );

  // Load non-secret runtime server config (/api/config)
  useEffect(() => {
    let active = true;
    fetch('/api/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((cfg: RuntimeConfig | null) => {
        if (active && cfg) setRuntimeConfig(cfg);
      })
      .catch(() => {
        // Fallback gracefully to local defaults if running offline
      });
    return () => {
      active = false;
    };
  }, []);

  // Automatic APK update check on Android startup (silent unless a newer release exists)
  useEffect(() => {
    if (!isNativeAndroidUpdaterAvailable()) return;
    let active = true;
    const t = window.setTimeout(() => {
      void checkForApkUpdate().then((info) => {
        if (active && info.hasUpdate) {
          setApkUpdate(info);
        }
      });
    }, 1800);
    return () => {
      active = false;
      window.clearTimeout(t);
    };
  }, []);

  // Sync Unity Ads Banner (BP_Banner_Android) on native Android APK
  useEffect(() => {
    const unsub = subscribeNativeBannerHeight(setNativeBannerHeight);
    return unsub;
  }, []);

  useEffect(() => {
    const shouldShow = screen === 'playing' && !state.admob.adFreePassOwned;
    setNativeBannerVisible(shouldShow);
  }, [screen, state.admob.adFreePassOwned]);

  // Firebase Auth listener & initial cloud hydration
  useEffect(() => {
    if (isAndroidAuthMode) return;
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (!u) {
        setCloudStatus('SIGN IN REQUIRED');
        setCloudWithdrawals([]);
        return;
      }
      if (!u.emailVerified) {
        setCloudStatus('UNVERIFIED EMAIL');
        return;
      }
      setCloudStatus('SYNCING...');
      try {
        await ensureUserProfile(
          u,
          resolveLeaderboardName(stateRef.current.playerName, u.displayName)
        );
        const cloudMeta = await loadCloudSaveWithMeta(u.uid);
        const cloudState = cloudMeta?.state || null;
        const local = stateRef.current;
        let activeState: GameState = local;

        if (cloudMeta && cloudState && cloudMeta.rawVersion < SAVE_VERSION) {
          // One-time v1 -> v2 cloud migration: keep local v2 progress (if any) and preserve all cloud SAT/username/history/cosmetics/VIP
          const merged = mergePreservedAccountData(local, cloudState);
          activeState = merged;
          stateRef.current = merged;
          setState(merged);
          gameRepository.save(merged, Date.now(), true);
          await saveToCloud(u.uid, merged, { allowOverwriteLower: true });
          await backupCloudSave(u.uid, merged);
          showToast('Mise à jour Cloud : progression réinitialisée (SAT & pseudo conservés)');
        } else {
          const cloudIsAhead = Boolean(cloudState && shouldPreferCloudSave(local, cloudState));
          if (cloudIsAhead && cloudState) {
            const merged = mergePreservedAccountData(cloudState, local);
            activeState = merged;
            setState(merged);
            gameRepository.save(merged, Date.now());
            showToast('Sauvegarde Firebase restaurée !');
          } else {
            await saveToCloud(u.uid, local);
          }
        }
        await syncLeaderboardEntry(
          u.uid,
          resolveLeaderboardName(activeState.playerName, u.displayName),
          activeState
        );
        try {
          const wd = await fetchUserWithdrawals(u.uid);
          setCloudWithdrawals(wd);
        } catch {
          setCloudWithdrawals([]);
        }
        lastCloudSyncRef.current = Date.now();
        setCloudStatus('FIREBASE SYNCED');
      } catch (err) {
        const status = classifyFirestoreError(err);
        setCloudStatus(status);
        showToast(`Firebase sync issue: ${status}`);
      }
    });
    return () => unsub();
  }, [isAndroidAuthMode, showToast]);

  // Handle Web redirect results & Android Chrome OAuth deep-link callback
  useEffect(() => {
    if (isAndroidAuthMode) return;
    void getRedirectResult(auth)
      .then((res) => {
        if (res) {
          showToast('Signed in — Firebase cloud save active');
        }
      })
      .catch(() => {
        // Ignore stale redirect errors on normal loads
      });

    window.__onNativeGoogleAuth = async (idToken: string, accessToken: string) => {
      if (!idToken && !accessToken) return false;
      setCloudStatus('VERIFYING GOOGLE...');
      try {
        const cred = GoogleAuthProvider.credential(idToken || null, accessToken || null);
        await signInWithCredential(auth, cred);
        showToast('Signed in with Google — Firebase cloud save active');
        return true;
      } catch (err: unknown) {
        const code = getAuthErrorCode(err);
        setCloudStatus(code ? `AUTH: ${code.replace('auth/', '')}` : 'AUTH ERROR');
        showToast(
          code
            ? `Google Auth error (${code}) — retry sign-in`
            : 'Could not verify Google token — please try signing in again'
        );
        return false;
      }
    };

    window.__onNativeGoogleAuthError = (code: number, message: string) => {
      if (code === 12501) {
        setCloudStatus('SIGN IN REQUIRED');
      } else if (code === 10) {
        setCloudStatus('SHA-1 REQUIRED');
      } else {
        setCloudStatus(`AUTH ERROR ${code}`);
      }
      showToast(message || `Google Sign-In error (${code})`);
    };

    window.AndroidNativeAuth?.consumePendingToken?.();
    return () => {
      delete window.__onNativeGoogleAuth;
      delete window.__onNativeGoogleAuthError;
    };
  }, [isAndroidAuthMode, showToast]);

  const cloudSyncTimerRef = useRef<number | null>(null);
  const pushCloudSync = useCallback(async (showMsg: boolean = false) => {
    const u = userRef.current;
    if (!u || !u.emailVerified) return;
    setCloudStatus('SYNCING...');
    try {
      const saveRes = await saveToCloud(u.uid, stateRef.current);
      if (!saveRes.saved && saveRes.reason === 'cloud_newer') {
        const cloudState = await loadCloudSave(u.uid);
        if (cloudState) {
          stateRef.current = cloudState;
          setState(cloudState);
          gameRepository.save(cloudState, Date.now());
          setCloudStatus('FIREBASE SYNCED');
          if (showMsg) showToast('Sauvegarde Cloud plus récente restaurée automatiquement');
          return;
        }
      }
      await syncLeaderboardEntry(
        u.uid,
        resolveLeaderboardName(stateRef.current.playerName, u.displayName),
        stateRef.current
      );
      lastCloudSyncRef.current = Date.now();
      setCloudStatus('FIREBASE SYNCED');
      if (showMsg) showToast('Firebase cloud save & leaderboard updated');
    } catch (err) {
      const status = classifyFirestoreError(err);
      setCloudStatus(status);
      if (showMsg) showToast(`Firebase sync failed: ${status}`);
    }
  }, [showToast]);

  const scheduleCloudSync = useCallback(
    (delayMs: number = 2000) => {
      if (!userRef.current?.emailVerified) return;
      if (cloudSyncTimerRef.current) window.clearTimeout(cloudSyncTimerRef.current);
      cloudSyncTimerRef.current = window.setTimeout(() => {
        cloudSyncTimerRef.current = null;
        void pushCloudSync(false);
      }, delayMs);
    },
    [pushCloudSync]
  );

  useEffect(() => {
    return () => {
      if (cloudSyncTimerRef.current) window.clearTimeout(cloudSyncTimerRef.current);
    };
  }, []);

  const handleSignIn = useCallback(async () => {
    const nativeAuth = window.AndroidNativeAuth;
    if (nativeAuth?.isNativeGoogleSignInAvailable?.() && nativeAuth.startNativeGoogleSignIn) {
      setCloudStatus('GOOGLE LOGIN...');
      nativeAuth.startNativeGoogleSignIn();
      return;
    }
    if (nativeAuth?.isAvailable?.()) {
      nativeAuth.openBrowserSignIn?.(getAndroidAuthUrl());
      showToast('Complete Google Sign-In in your browser...');
      return;
    }
    try {
      await signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
      showToast('Signed in — Firebase cloud save active');
    } catch (err: unknown) {
      const code = getAuthErrorCode(err);
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment' ||
        code === 'auth/web-storage-unsupported'
      ) {
        try {
          await signInWithRedirect(auth, googleProvider, browserPopupRedirectResolver);
          return;
        } catch (redirectErr: unknown) {
          const rCode = getAuthErrorCode(redirectErr);
          showToast(rCode ? `Redirect failed (${rCode})` : 'Google Sign-In redirect failed');
          return;
        }
      }
      if (code === 'auth/unauthorized-domain') {
        setCloudStatus('DOMAIN BLOCKED');
        showToast('Domain not authorized in Firebase Auth settings');
      } else {
        setCloudStatus(code ? `AUTH: ${code.replace('auth/', '')}` : 'SIGN IN REQUIRED');
        showToast(code ? `Sign-in failed (${code})` : 'Sign-in cancelled or blocked');
      }
    }
  }, [showToast]);

  const handleSignOut = useCallback(async () => {
    try {
      window.AndroidNativeAuth?.signOutNative?.();
      await signOut(auth);
      showToast('Signed out — local save kept');
    } catch {
      showToast('Could not sign out right now');
    }
  }, [showToast]);

  // Mirror state machine to body dataset for inspection & accessibility
  useEffect(() => {
    document.body.dataset.state = screen;
  }, [screen]);

  // Sync active HUD theme globally so top bar, bottom dock, panels & modals restyle immediately
  useEffect(() => {
    document.documentElement.dataset.hudTheme = state.settings.activeTheme;
  }, [state.settings.activeTheme]);

  // Sync audio settings
  useEffect(() => {
    soundEngine.syncSettings(state.settings);
  }, [state.settings]);

  // Simulation heartbeat (4 Hz discrete state updates — zero 60Hz React churn)
  useEffect(() => {
    if (screen !== 'playing') return;
    let last = Date.now();
    const id = window.setInterval(() => {
      const now = Date.now();
      const dt = Math.min(1, (now - last) / 1000);
      last = now;
      setNowMs(now);
      setState((prev) => advanceSimulation(prev, dt, now));
    }, 250);
    return () => window.clearInterval(id);
  }, [screen]);

  // Autosave locally every 5s and sync to Firestore every 30s (quota-safe)
  useEffect(() => {
    const id = window.setInterval(() => {
      const now = Date.now();
      gameRepository.save(stateRef.current, now);
      if (userRef.current?.emailVerified && now - lastCloudSyncRef.current >= 30_000) {
        void pushCloudSync(false);
      }
    }, 5000);

    const persistNow = () => {
      gameRepository.save(stateRef.current, Date.now());
      if (document.visibilityState === 'hidden' && userRef.current?.emailVerified) {
        void pushCloudSync(false);
      }
    };
    window.addEventListener('beforeunload', persistNow);
    document.addEventListener('visibilitychange', persistNow);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('beforeunload', persistNow);
      document.removeEventListener('visibilitychange', persistNow);
    };
  }, [pushCloudSync]);

  // Global keyboard shortcuts (M = mute, Escape = close modals)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === 'Escape') {
        setShowSettings(false);
        setShowChangelog(false);
        setShowStats(false);
        setShowCashOut(false);
        setShowLeaderboard(false);
        if (showTutorial) {
          setShowTutorial(false);
          try {
            localStorage.setItem(TUTORIAL_STORAGE_KEY, '1');
          } catch {
            // ignore storage errors
          }
        }
      } else if ((e.key === 'm' || e.key === 'M') && screen === 'playing') {
        setState((prev) => ({
          ...prev,
          settings: { ...prev.settings, muted: !prev.settings.muted },
        }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, showTutorial]);

  const finishTutorial = useCallback((showDoneToast: boolean = false) => {
    setShowTutorial(false);
    try {
      localStorage.setItem(TUTORIAL_STORAGE_KEY, '1');
    } catch {
      // ignore storage errors
    }
    if (showDoneToast) {
      soundEngine.playClaim();
      showToast('Tutorial complete — happy mining!');
    }
  }, [showToast]);

  const handleReplayTutorial = useCallback(() => {
    setShowSettings(false);
    setActiveTab('mine');
    setTutorialStep(0);
    setShowTutorial(true);
    soundEngine.playClick();
  }, []);

  const handleStartUpdateDownload = useCallback(
    async (info: ApkUpdateInfo) => {
      setIsBackingUpForUpdate(true);
      const now = Date.now();
      gameRepository.save(stateRef.current, now);
      const u = userRef.current;
      if (u?.emailVerified) {
        try {
          await saveToCloud(u.uid, stateRef.current);
          await backupCloudSave(u.uid, stateRef.current);
          lastCloudSyncRef.current = now;
          setCloudStatus('FIREBASE SYNCED');
          showToast('Sauvegarde Cloud + locale sécurisée ! Lancement de la mise à jour...');
        } catch {
          showToast('Sauvegarde locale sécurisée. Lancement de la mise à jour...');
        }
      } else {
        showToast('Sauvegarde locale sécurisée. Lancement de la mise à jour...');
      }
      launchApkUpdateDownload(info.apkUrl);
      setIsBackingUpForUpdate(false);
      setApkUpdate(null);
    },
    [showToast]
  );

  const handleCheckUpdates = useCallback(async () => {
    const currentVersion = getInstalledAppVersion();
    setUpdateCheckState({
      status: 'checking',
      checkedAtMs: Date.now(),
      message: isNativeAndroidUpdaterAvailable()
        ? 'Interrogation de GitHub Releases...'
        : 'Vérification du cache Web / PWA...',
      updateInfo: null,
    });

    if (isNativeAndroidUpdaterAvailable()) {
      const info = await checkForApkUpdate();
      const checkedAtMs = Date.now();
      if (info.hasUpdate) {
        setUpdateCheckState({
          status: 'update_available',
          checkedAtMs,
          message: `Nouvelle version v${info.remoteVersion} disponible (installée : v${info.currentVersion}).${info.notes ? ` — ${info.notes}` : ''}`,
          updateInfo: info,
        });
        showToast(`Mise à jour v${info.remoteVersion} prête !`);
      } else if (info.error) {
        setUpdateCheckState({
          status: 'error',
          checkedAtMs,
          message: `Vérification impossible : ${info.error}`,
          updateInfo: null,
        });
        showToast('Impossible de vérifier les mises à jour');
      } else {
        setUpdateCheckState({
          status: 'up_to_date',
          checkedAtMs,
          message: `Tout est à jour (v${info.currentVersion}).`,
          updateInfo: null,
        });
        showToast(`Déjà à jour (v${info.currentVersion})`);
      }
      return;
    }

    const res = await triggerWebPwaUpdateCheck();
    const checkedAtMs = Date.now();
    if (res.status === 'updated') {
      setUpdateCheckState({
        status: 'up_to_date',
        checkedAtMs,
        message: 'Nouvelle version téléchargée — rechargement imminent...',
        updateInfo: null,
      });
      showToast('Nouvelle version chargée — rechargement...');
      window.setTimeout(() => window.location.reload(), 900);
    } else if (res.status === 'error') {
      setUpdateCheckState({
        status: 'error',
        checkedAtMs,
        message: `Erreur vérification Web : ${res.detail || 'réseau indisponible'}.`,
        updateInfo: null,
      });
    } else if (res.status === 'unsupported') {
      setUpdateCheckState({
        status: 'web_auto',
        checkedAtMs,
        message: `Version Web v${currentVersion} active — mise à jour automatique au rechargement de la page.`,
        updateInfo: null,
      });
    } else {
      setUpdateCheckState({
        status: 'up_to_date',
        checkedAtMs,
        message: `Dernière version Web active (v${currentVersion}).`,
        updateInfo: null,
      });
      showToast(`Version Web à jour (v${currentVersion})`);
    }
  }, [showToast]);

  const handleStartGame = useCallback(() => {
    document.body.dataset.state = 'playing';
    (document.activeElement as HTMLElement | null)?.blur();
    setScreen('playing');
    soundEngine.startAmbient();
    soundEngine.playClick();
  }, []);

  const bumpFloorPulse = useCallback((floorId: number) => {
    setPulseCounters((prev) => ({ ...prev, [floorId]: (prev[floorId] || 0) + 1 }));
  }, []);

  const handleTapFloor = useCallback(
    (floorId: number) => {
      soundEngine.playTap();
      bumpFloorPulse(floorId);
      setState((prev) => applyManualTap(prev, Date.now()).state);
    },
    [bumpFloorPulse]
  );

  const handleUpgradeFloor = useCallback(
    (floorId: number) => {
      soundEngine.playUpgrade();
      bumpFloorPulse(floorId);
      setState((prev) => {
        const next = upgradeFloor(prev, floorId);
        gameRepository.save(next, Date.now());
        return next;
      });
    },
    [bumpFloorPulse]
  );

  const handleUnlockFloor = useCallback(
    (floorId: number) => {
      soundEngine.playUnlockFloor();
      bumpFloorPulse(floorId);
      const prev = stateRef.current;
      const now = Date.now();
      const next = unlockFloor(prev, floorId, now);
      setState(next);
      gameRepository.save(next, now);
      if (next.floors[floorId]?.unlocked && !prev.floors[floorId]?.unlocked) {
        showToast(`Floor ${floorId} excavated and online`);
        scheduleCloudSync();
        maybeShowAdBreak(next);
      }
    },
    [bumpFloorPulse, maybeShowAdBreak, scheduleCloudSync, showToast]
  );

  const handleChangeBuyAmount = useCallback((amount: 1 | 10 | 100 | 'max') => {
    soundEngine.playClick();
    setState((prev) => ({ ...prev, settings: { ...prev.settings, buyAmount: amount } }));
  }, []);

  const handleStartResearch = useCallback(
    (researchId: string) => {
      soundEngine.playClick();
      setState((prev) => {
        const next = startResearch(prev, researchId, Date.now());
        gameRepository.save(next, Date.now());
        scheduleCloudSync();
        return next;
      });
    },
    [scheduleCloudSync]
  );

  const handleInstantResearch = useCallback(() => {
    soundEngine.playUpgrade();
    setState((prev) => {
      const next = finishResearchInstantly(prev);
      gameRepository.save(next, Date.now());
      scheduleCloudSync();
      showToast('Research completed');
      return next;
    });
  }, [scheduleCloudSync, showToast]);

  const handleClaimMission = useCallback(
    (missionId: string) => {
      soundEngine.playClaim();
      setState((prev) => {
        const next = claimMission(prev, missionId, false, Date.now());
        gameRepository.save(next, Date.now());
        scheduleCloudSync();
        showToast('Mission reward claimed');
        return next;
      });
    },
    [scheduleCloudSync, showToast]
  );

  const handleRecruitWorker = useCallback(
    (workerId: string) => {
      soundEngine.playUpgrade();
      setState((prev) => {
        const next = recruitWorker(prev, workerId);
        gameRepository.save(next, Date.now());
        scheduleCloudSync();
        showToast('Crew member recruited');
        return next;
      });
    },
    [scheduleCloudSync, showToast]
  );

  const handleLevelWorker = useCallback((workerId: string) => {
    soundEngine.playUpgrade();
    setState((prev) => levelUpWorker(prev, workerId));
  }, []);

  const handlePromoteWorker = useCallback(
    (workerId: string) => {
      soundEngine.playUnlockFloor();
      setState((prev) => {
        const next = promoteWorker(prev, workerId);
        gameRepository.save(next, Date.now());
        scheduleCloudSync();
        showToast('Worker promoted');
        return next;
      });
    },
    [scheduleCloudSync, showToast]
  );

  const handleAssignWorker = useCallback((workerId: string, floorId: number | null) => {
    soundEngine.playClick();
    setState((prev) => assignWorkerToFloor(prev, workerId, floorId));
  }, []);

  const handlePrestigeConfirm = useCallback(() => {
    soundEngine.playPrestige();
    const prev = stateRef.current;
    const now = Date.now();
    const earned = calculatePrestigeTokensEarned(prev);
    const next = performPrestigeReset(prev, now);
    setState(next);
    gameRepository.save(next, now);
    scheduleCloudSync(500);
    showToast(`Prestige complete: +${earned} Empire Tokens`);
    setActiveTab('mine');
    maybeShowAdBreak(next);
  }, [maybeShowAdBreak, scheduleCloudSync, showToast]);

  const handleBuyPrestigeUpgrade = useCallback((upgradeId: string) => {
    soundEngine.playUpgrade();
    setState((prev) => {
      const next = buyPrestigeUpgrade(prev, upgradeId);
      gameRepository.save(next, Date.now());
      scheduleCloudSync();
      return next;
    });
  }, [scheduleCloudSync]);

  const handlePurchaseOffer = useCallback(
    (offerId: string) => {
      soundEngine.playClaim();
      setState((prev) => {
        const res = applyShopOffer(prev, offerId, Date.now());
        showToast(res.message);
        if (res.ok) {
          gameRepository.save(res.state, Date.now());
          scheduleCloudSync();
        }
        return res.state;
      });
    },
    [scheduleCloudSync, showToast]
  );

  const handleAdComplete = useCallback(() => {
    if (!pendingAd) return;
    const now = Date.now();
    if (pendingAd.mode === 'interstitial') {
      setState((prev) => recordInterstitialShown(prev, now));
      setSessionInterstitials((n) => n + 1);
      setPendingAd(null);
      showToast('Returned to mine');
      return;
    }

    const placement = pendingAd.placement;
    if (!placement) {
      setPendingAd(null);
      return;
    }

    soundEngine.playClaim();

    if (placement === 'mission_double' && pendingAd.missionId) {
      const mId = pendingAd.missionId;
      setState((prev) => {
        const withAd = grantAdMobReward(prev, 'mission_double', now).state;
        const next = claimMission(withAd, mId, true, now);
        gameRepository.save(next, now);
        return next;
      });
      showToast('2x Mission reward claimed via Unity Ads');
    } else if (placement === 'quest_double') {
      const withAd = grantAdMobReward(stateRef.current, 'quest_double', now).state;
      const res = claimActiveQuest(withAd, true, now);
      setState(res.state);
      gameRepository.save(res.state, now);
      if (res.satGained > 0) {
        showToast(`Quest 2X: +${res.satGained} SAT & +${formatNumber(res.coinsGained)} Coins!`);
      } else {
        showToast('Ad watched — finish the Mission bar to claim 2X SAT');
      }
    } else if (placement === 'offline_double' && offlineReport) {
      const report = offlineReport;
      setOfflineReport(null);
      setState((prev) => {
        const withAd = grantAdMobReward(prev, 'offline_double', now).state;
        const next = applyOfflineEarnings(withAd, report, true, now);
        gameRepository.save(next, now);
        return next;
      });
      showToast('2x Offline earnings collected via Unity Ads');
    } else {
      setState((prev) => {
        const res = grantAdMobReward(prev, placement, now);
        gameRepository.save(res.state, now);
        showToast(res.summary);
        return res.state;
      });
    }

    setPendingAd(null);
  }, [offlineReport, pendingAd, showToast]);

  const handleAdSkip = useCallback(() => {
    setPendingAd((curr) => {
      if (curr) {
        showToast(curr.mode === 'rewarded' ? 'Ad skipped — no reward granted' : 'Ad closed');
      }
      return null;
    });
  }, [showToast]);

  const handleOfflineClaim = useCallback(
    (doubled: boolean) => {
      if (!offlineReport) return;
      if (doubled) {
        setPendingAd({ mode: 'rewarded', placement: 'offline_double' });
        return;
      }
      soundEngine.playClaim();
      const now = Date.now();
      setState((prev) => {
        const next = offlineReport.wasClockAnomaly
          ? { ...prev, lastSavedAt: now }
          : applyOfflineEarnings(prev, offlineReport, false, now);
        gameRepository.save(next, now);
        return next;
      });
      setOfflineReport(null);
    },
    [offlineReport]
  );

  const handleResetSave = useCallback(() => {
    const fresh = gameRepository.reset();
    stateRef.current = fresh;
    setState(fresh);
    setShowSettings(false);
    setActiveTab('mine');
    const u = userRef.current;
    if (u?.emailVerified) {
      void (async () => {
        try {
          await saveToCloud(u.uid, fresh, { allowOverwriteLower: true });
          await syncLeaderboardEntry(
            u.uid,
            resolveLeaderboardName(fresh.playerName, u.displayName),
            fresh
          );
          lastCloudSyncRef.current = Date.now();
          setCloudStatus('FIREBASE SYNCED');
          showToast('Local & Firebase cloud save reset');
        } catch (err) {
          setCloudStatus(classifyFirestoreError(err));
          showToast('Local reset done — cloud reset failed');
        }
      })();
    } else {
      showToast('Game save reset');
    }
  }, [showToast]);

  const handleExportBackup = useCallback(() => {
    const json = gameRepository.exportJson(stateRef.current);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `crypto-empire-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Backup file downloaded');
  }, [showToast]);

  const handleImportBackup = useCallback(
    (rawJson: string) => {
      const res = gameRepository.importJson(rawJson);
      if (!res.ok || !res.state) {
        showToast(res.error || 'Fichier de sauvegarde invalide');
        return;
      }
      stateRef.current = res.state;
      setState(res.state);
      showToast('Sauvegarde restaurée avec succès !');
      scheduleCloudSync(400);
    },
    [scheduleCloudSync, showToast]
  );

  const handleClaimQuest = useCallback(
    (doubled: boolean) => {
      if (doubled) {
        setPendingAd({ mode: 'rewarded', placement: 'quest_double' });
        return;
      }
      const now = Date.now();
      const res = claimActiveQuest(stateRef.current, false, now);
      if (res.satGained > 0) {
        soundEngine.playClaim();
        setState(res.state);
        gameRepository.save(res.state, now);
        scheduleCloudSync(500);
        showToast(
          res.cycleCompleted
            ? `SAT Cycle cleared! +${res.satGained} SAT & +${formatNumber(res.coinsGained)} Coins!`
            : `Quest cleared: +${res.satGained} SAT & +${formatNumber(res.coinsGained)} Coins!`
        );
        if (res.cycleCompleted) {
          maybeShowAdBreak(res.state);
        }
      }
    },
    [maybeShowAdBreak, scheduleCloudSync, showToast]
  );

  const claimableMissionsCount = useMemo(
    () =>
      MISSIONS.filter(
        (m) =>
          !state.claimedMissions.includes(m.id) &&
          getMissionProgress(state, m) >= m.target
      ).length,
    [state]
  );

  const canStartAnyResearch = useMemo(
    () => RESEARCH_NODES.some((n) => canStartResearch(state, n.id)),
    [state]
  );

  const canRecruitWorker = useMemo(
    () =>
      WORKERS.some(
        (w) =>
          !state.workers[w.id] &&
          state.coins >= w.hireCostCoins &&
          state.gems >= w.hireCostGems
      ),
    [state]
  );

  const canPrestige = calculatePrestigeTokensEarned(state) > 0;

  if (isAndroidAuthMode) {
    return <AndroidOAuthHandoff />;
  }

  if (screen === 'title') {
    return (
      <TitleScreen
        hasSavedGame={initialLoad.restoredFromSave}
        userEmail={user?.email || null}
        language={state.settings.language}
        onStart={handleStartGame}
        onSignIn={() => void handleSignIn()}
      />
    );
  }

  return (
    <div
      data-hud-theme={state.settings.activeTheme}
      className={`w-full h-full flex flex-col overflow-hidden bg-[#324254] ${
        nativeBannerHeight > 0 ? 'pb-[50px]' : ''
      }`}
    >
      <TopResourceBar
        state={state}
        nowMs={nowMs}
        onOpenSettings={() => setShowSettings(true)}
        onOpenStats={() => setShowStats(true)}
        onToggleMute={() =>
          setState((prev) => ({
            ...prev,
            settings: { ...prev.settings, muted: !prev.settings.muted },
          }))
        }
        onOpenShop={() => setActiveTab('shop')}
        onOpenCashOut={() => setShowCashOut(true)}
      />

      <main className="relative flex-1 min-h-0 overflow-hidden">
        {(activeTab === 'mine' || activeTab === 'upgrades') && (
          <MineView
            state={state}
            nowMs={nowMs}
            pulseCounters={pulseCounters}
            onTapFloor={handleTapFloor}
            onUpgradeFloor={handleUpgradeFloor}
            onUnlockFloor={handleUnlockFloor}
            onChangeBuyAmount={handleChangeBuyAmount}
            onOpenWorkers={() => {
              setEmpireSubTab('workers');
              setActiveTab('empire');
            }}
            onOpenStats={() => setShowStats(true)}
            onOpenMissions={() => setActiveTab('missions')}
            onOpenShop={() => setActiveTab('shop')}
            onOpenCashOut={() => setShowCashOut(true)}
            onOpenLeaderboard={() => setShowLeaderboard(true)}
            onNavigateTab={setActiveTab}
            onClaimQuest={handleClaimQuest}
            onWatchRewardedAd={(placement) =>
              setPendingAd({ mode: 'rewarded', placement })
            }
          />
        )}

        {activeTab === 'research' && (
          <ResearchView
            state={state}
            nowMs={nowMs}
            onStartResearch={handleStartResearch}
            onInstantFinish={handleInstantResearch}
          />
        )}

        {activeTab === 'missions' && (
          <MissionsView
            state={state}
            onClaimMission={handleClaimMission}
            onClaimMissionDoubledWithAd={(missionId) =>
              setPendingAd({ mode: 'rewarded', placement: 'mission_double', missionId })
            }
            onClaimQuest={handleClaimQuest}
            onNavigateTab={setActiveTab}
          />
        )}

        {activeTab === 'empire' && (
          <EmpireView
            state={state}
            initialSubTab={empireSubTab}
            userEmail={user?.email || null}
            cloudStatus={cloudStatus}
            onSignIn={() => void handleSignIn()}
            onSyncNow={() => void pushCloudSync(true)}
            onOpenLeaderboard={() => setShowLeaderboard(true)}
            onRecruitWorker={handleRecruitWorker}
            onLevelWorker={handleLevelWorker}
            onPromoteWorker={handlePromoteWorker}
            onAssignWorker={handleAssignWorker}
            onPrestigeConfirm={handlePrestigeConfirm}
            onBuyPrestigeUpgrade={handleBuyPrestigeUpgrade}
          />
        )}

        {activeTab === 'shop' && (
          <ShopView
            state={state}
            nowMs={nowMs}
            sessionInterstitials={sessionInterstitials}
            runtimeConfig={runtimeConfig}
            onWatchRewardedAd={(placement) =>
              setPendingAd({ mode: 'rewarded', placement })
            }
            onPurchaseOffer={handlePurchaseOffer}
            onOpenCashOut={() => setShowCashOut(true)}
          />
        )}

        {/* Brief non-blocking feedback toast */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed bottom-[68px] sm:bottom-[76px] left-1/2 -translate-x-1/2 z-[60] px-3.5 py-2 max-w-[calc(100%-1.5rem)] bg-[#26201A] border-2 border-[#F5A623] text-[10px] sm:text-xs font-pixel font-bold text-[#FFE29A] shadow-lg text-center"
          >
            {toast}
          </div>
        )}
      </main>

      <BottomNavDock
        activeTab={activeTab}
        onSelectTab={(tab) => {
          soundEngine.unlockFromGesture();
          soundEngine.playClick();
          setActiveTab(tab);
        }}
        claimableMissionsCount={claimableMissionsCount}
        hasActiveResearch={Boolean(state.activeResearch)}
        canStartAnyResearch={canStartAnyResearch}
        canPrestige={canPrestige}
        canRecruitWorker={canRecruitWorker}
        theme={state.settings.activeTheme}
        language={state.settings.language}
      />

      {/* Focused Modals */}
      {offlineReport && !pendingAd && (
        <OfflineEarningsModal report={offlineReport} onClaim={handleOfflineClaim} />
      )}

      {pendingAd && (
        <AdMobModal
          mode={pendingAd.mode}
          placement={pendingAd.placement}
          runtimeConfig={runtimeConfig}
          onComplete={handleAdComplete}
          onSkip={handleAdSkip}
        />
      )}

      {showSettings && (
        <SettingsModal
          state={state}
          userEmail={user?.email || null}
          cloudStatus={cloudStatus}
          onClose={() => setShowSettings(false)}
          onUpdateSettings={(patch) =>
            setState((prev) => {
              const next = { ...prev, settings: { ...prev.settings, ...patch } };
              gameRepository.save(next, Date.now());
              return next;
            })
          }
          onResetSave={handleResetSave}
          onSignIn={() => void handleSignIn()}
          onSignOut={() => void handleSignOut()}
          onSyncNow={() => void pushCloudSync(true)}
          onExportBackup={handleExportBackup}
          onImportBackup={handleImportBackup}
          onReplayTutorial={handleReplayTutorial}
          appVersion={getInstalledAppVersion()}
          isNativeAndroid={isNativeAndroidUpdaterAvailable()}
          updateCheckState={updateCheckState}
          onCheckUpdates={() => void handleCheckUpdates()}
          onStartUpdateDownload={(info) => void handleStartUpdateDownload(info)}
          onOpenChangelog={() => setShowChangelog(true)}
        />
      )}

      {showChangelog && (
        <ChangelogModal
          language={state.settings.language}
          appVersion={getInstalledAppVersion()}
          onClose={() => setShowChangelog(false)}
        />
      )}

      {apkUpdate && (
        <UpdateAvailableModal
          info={apkUpdate}
          isBackingUp={isBackingUpForUpdate}
          onDownload={() => void handleStartUpdateDownload(apkUpdate)}
          onClose={() => setApkUpdate(null)}
        />
      )}

      {showStats && <StatsModal state={state} onClose={() => setShowStats(false)} />}

      {showLeaderboard && (
        <LeaderboardModal
          isSignedIn={Boolean(user)}
          currentUid={user?.uid || null}
          playerName={state.playerName}
          googleDisplayName={user?.displayName}
          onSaveUsername={async (rawName: string) => {
            const check = validateUsername(rawName);
            if (!check.ok) throw new Error('Invalid username');
            const updated = { ...stateRef.current, playerName: check.value };
            stateRef.current = updated;
            setState(updated);
            gameRepository.save(updated, Date.now());
            const u = userRef.current;
            if (u?.emailVerified) {
              await ensureUserProfile(u, check.value);
              await updateUserProfileDisplayName(u.uid, check.value);
              await syncLeaderboardEntry(u.uid, check.value, updated);
              scheduleCloudSync(800);
            }
            showToast(`Pseudo : ${check.value}`);
          }}
          onSignIn={() => void handleSignIn()}
          onClose={() => setShowLeaderboard(false)}
        />
      )}

      {showCashOut && (
        <CashOutModal
          state={state}
          nowMs={nowMs}
          isSignedIn={Boolean(user?.emailVerified)}
          cloudWithdrawals={cloudWithdrawals}
          runtimeConfig={runtimeConfig}
          onSignIn={() => void handleSignIn()}
          onClose={() => setShowCashOut(false)}
          onWatchSatAd={() => {
            setShowCashOut(false);
            setPendingAd({ mode: 'rewarded', placement: 'sat_drop' });
          }}
          onRequestWithdraw={async (method, address) => {
            const now = Date.now();
            const currentUser = userRef.current;
            let initialStatus: 'pending_review' | 'paid' = 'pending_review';

            if (method === 'ZBD' && runtimeConfig?.zbdLive) {
              if (!currentUser?.emailVerified) {
                showToast('Sign in with a verified Google account for live ZBD payouts.');
                return false;
              }
              const amountSat = Math.floor(stateRef.current.satPoints);
              try {
                const idToken = await currentUser.getIdToken();
                const idempotencyKey = `zbd_${now}_${Math.random().toString(36).slice(2, 10)}`;
                const resp = await fetch('/api/payouts/zbd/send', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${idToken}`,
                  },
                  body: JSON.stringify({
                    destination: address,
                    amountSat,
                    idempotencyKey,
                  }),
                });
                const json = (await resp.json().catch(() => null)) as {
                  ok?: boolean;
                  error?: string;
                  zbdLive?: boolean;
                  status?: string;
                  realSatsSent?: number;
                } | null;

                if (resp.status === 503 && json?.zbdLive === false) {
                  // Server key unset; continue with honest pending_review ledger queue
                  initialStatus = 'pending_review';
                } else if (!resp.ok || !json?.ok) {
                  showToast(json?.error || 'ZBD payout failed. Your SAT balance was kept.');
                  return false;
                } else {
                  initialStatus = json.status === 'paid' ? 'paid' : 'pending_review';
                }
              } catch {
                showToast('Network error reaching ZBD server. Your SAT balance was kept.');
                return false;
              }
            }

            const res = requestSatWithdrawal(stateRef.current, method, address, now, initialStatus);
            showToast(res.message);
            if (!res.ok) return false;
            setState(res.state);
            gameRepository.save(res.state, now);
            const lastReq = res.state.withdrawHistory[0];
            if (currentUser?.emailVerified && lastReq) {
              const uid = currentUser.uid;
              void (async () => {
                try {
                  await createCloudWithdrawalRequest(
                    uid,
                    lastReq.method,
                    lastReq.address,
                    lastReq.amountSat,
                    lastReq.amountEur
                  );
                  await saveToCloud(uid, res.state);
                  const wd = await fetchUserWithdrawals(uid);
                  setCloudWithdrawals(wd);
                } catch {
                  showToast('Saved locally — cloud ledger sync will retry');
                }
              })();
            }
            return true;
          }}
        />
      )}

      {showTutorial &&
        !offlineReport &&
        !pendingAd &&
        !showSettings &&
        !showChangelog &&
        !showStats &&
        !showCashOut &&
        !showLeaderboard && (
          <TutorialOverlay
            stepIndex={tutorialStep}
            totalTaps={state.stats.totalTaps}
            totalUpgrades={state.stats.totalUpgradesBought}
            questIndex={state.questIndex}
            language={state.settings.language}
            onChangeStep={setTutorialStep}
            onEnsureTab={(tab) => setActiveTab((curr) => (curr === tab ? curr : tab))}
            onComplete={() => finishTutorial(true)}
            onSkip={() => finishTutorial(false)}
          />
        )}
    </div>
  );
}
