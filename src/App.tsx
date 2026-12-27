import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  browserPopupRedirectResolver,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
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
  createCloudWithdrawalRequest,
  ensureUserProfile,
  fetchUserWithdrawals,
  loadCloudSave,
  saveToCloud,
  syncLeaderboardEntry,
  type CloudWithdrawalDoc,
} from './game/cloudRepository';
import { MISSIONS } from './game/data';
import {
  advanceSimulation,
  applyManualTap,
  applyOfflineEarnings,
  applyShopOffer,
  assignWorkerToFloor,
  buyPrestigeUpgrade,
  calculateOfflineEarnings,
  calculatePrestigeTokensEarned,
  claimActiveQuest,
  claimMission,
  exchangeCryptoToCoins,
  finishResearchInstantly,
  getMissionProgress,
  grantAdMobReward,
  levelUpWorker,
  MIN_OFFLINE_SEC_FOR_MODAL,
  performPrestigeReset,
  promoteWorker,
  recruitWorker,
  requestSatWithdrawal,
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
import { UpgradesExchangeView } from './components/UpgradesExchangeView';
import {
  checkForApkUpdate,
  getInstalledAppVersion,
  isNativeAndroidUpdaterAvailable,
  launchApkUpdateDownload,
  triggerWebPwaUpdateCheck,
  type ApkUpdateInfo,
} from './game/updater';

interface PendingAd {
  mode: 'rewarded' | 'interstitial';
  placement?: AdRewardPlacement;
  missionId?: string;
}

export default function App() {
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
  const [user, setUser] = useState<User | null>(null);
  const [cloudStatus, setCloudStatus] = useState<string>('LOCAL ONLY');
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
    initialLoad.tamperWarning ? initialLoad.tamperWarning : null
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
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (!u) {
        setCloudStatus('LOCAL ONLY');
        setCloudWithdrawals([]);
        return;
      }
      if (!u.emailVerified) {
        setCloudStatus('UNVERIFIED EMAIL');
        return;
      }
      setCloudStatus('SYNCING...');
      try {
        await ensureUserProfile(u, stateRef.current.playerName);
        const cloudState = await loadCloudSave(u.uid);
        const local = stateRef.current;
        if (
          cloudState &&
          (cloudState.lifetimeCoins > local.lifetimeCoins ||
            cloudState.questIndex > local.questIndex)
        ) {
          setState(cloudState);
          gameRepository.save(cloudState, Date.now());
        } else {
          await saveToCloud(u.uid, local);
        }
        await syncLeaderboardEntry(u.uid, u.displayName || local.playerName, cloudState && cloudState.lifetimeCoins > local.lifetimeCoins ? cloudState : local);
        const wd = await fetchUserWithdrawals(u.uid);
        setCloudWithdrawals(wd);
        lastCloudSyncRef.current = Date.now();
        setCloudStatus('SYNCED');
      } catch {
        setCloudStatus('OFFLINE CACHE');
      }
    });
    return () => unsub();
  }, []);

  const pushCloudSync = useCallback(async (showMsg: boolean = false) => {
    const u = userRef.current;
    if (!u || !u.emailVerified) return;
    setCloudStatus('SYNCING...');
    try {
      await saveToCloud(u.uid, stateRef.current);
      await syncLeaderboardEntry(u.uid, u.displayName || stateRef.current.playerName, stateRef.current);
      lastCloudSyncRef.current = Date.now();
      setCloudStatus('SYNCED');
      if (showMsg) showToast('Cloud save & leaderboard updated');
    } catch {
      setCloudStatus('SYNC RETRY');
      if (showMsg) showToast('Could not reach cloud save right now');
    }
  }, [showToast]);

  const handleSignIn = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
      showToast('Signed in — cloud save active');
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (isNativeAndroidUpdaterAvailable() || code === 'auth/unauthorized-domain') {
        showToast(
          'Add "localhost" in Firebase Authorized Domains or sign in via Web/PWA to sync'
        );
      } else {
        showToast('Sign-in cancelled or blocked');
      }
    }
  }, [showToast]);

  const handleSignOut = useCallback(async () => {
    try {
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

  const handleCheckUpdates = useCallback(async () => {
    if (isNativeAndroidUpdaterAvailable()) {
      showToast('Checking GitHub Releases...');
      const info = await checkForApkUpdate();
      if (info.hasUpdate) {
        setShowSettings(false);
        setApkUpdate(info);
      } else if (info.error) {
        showToast('Could not check updates right now');
      } else {
        showToast(`Up to date (v${info.currentVersion})`);
      }
      return;
    }
    const status = await triggerWebPwaUpdateCheck();
    if (status === 'updated') {
      showToast('New version downloaded — reloading...');
      window.setTimeout(() => window.location.reload(), 900);
    } else {
      showToast(`Latest web version active (v${getInstalledAppVersion()})`);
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
      setState((prev) => {
        const next = unlockFloor(prev, floorId, Date.now());
        gameRepository.save(next, Date.now());
        if (next.floors[floorId]?.unlocked && !prev.floors[floorId]?.unlocked) {
          showToast(`Floor ${floorId} excavated and online`);
        }
        return next;
      });
    },
    [bumpFloorPulse, showToast]
  );

  const handleChangeBuyAmount = useCallback((amount: 1 | 10 | 100 | 'max') => {
    soundEngine.playClick();
    setState((prev) => ({ ...prev, settings: { ...prev.settings, buyAmount: amount } }));
  }, []);

  const handleExchangeCrypto = useCallback(
    (symbol: string) => {
      setState((prev) => {
        const res = exchangeCryptoToCoins(prev, symbol, 1);
        if (res.coinsReceived > 0) {
          soundEngine.playClaim();
          showToast(`Exchanged ${symbol} for +${formatNumber(res.coinsReceived)} coins`);
          gameRepository.save(res.state, Date.now());
        }
        return res.state;
      });
    },
    [showToast]
  );

  const handleStartResearch = useCallback(
    (researchId: string) => {
      soundEngine.playClick();
      setState((prev) => {
        const next = startResearch(prev, researchId, Date.now());
        gameRepository.save(next, Date.now());
        return next;
      });
    },
    []
  );

  const handleInstantResearch = useCallback(() => {
    soundEngine.playUpgrade();
    setState((prev) => {
      const next = finishResearchInstantly(prev);
      gameRepository.save(next, Date.now());
      showToast('Research completed');
      return next;
    });
  }, [showToast]);

  const handleClaimMission = useCallback(
    (missionId: string) => {
      soundEngine.playClaim();
      setState((prev) => {
        const next = claimMission(prev, missionId, false, Date.now());
        gameRepository.save(next, Date.now());
        showToast('Mission reward claimed');
        return next;
      });
    },
    [showToast]
  );

  const handleRecruitWorker = useCallback(
    (workerId: string) => {
      soundEngine.playUpgrade();
      setState((prev) => {
        const next = recruitWorker(prev, workerId);
        gameRepository.save(next, Date.now());
        showToast('Crew member recruited');
        return next;
      });
    },
    [showToast]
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
        showToast('Worker promoted');
        return next;
      });
    },
    [showToast]
  );

  const handleAssignWorker = useCallback((workerId: string, floorId: number | null) => {
    soundEngine.playClick();
    setState((prev) => assignWorkerToFloor(prev, workerId, floorId));
  }, []);

  const handlePrestigeConfirm = useCallback(() => {
    soundEngine.playPrestige();
    setState((prev) => {
      const earned = calculatePrestigeTokensEarned(prev);
      const next = performPrestigeReset(prev, Date.now());
      gameRepository.save(next, Date.now());
      showToast(`Prestige complete: +${earned} Empire Tokens`);
      // Natural break interstitial check (only if cooldown & policy allow)
      if (canShowInterstitial(next, Date.now(), sessionInterstitials)) {
        setPendingAd({ mode: 'interstitial' });
      }
      return next;
    });
    setActiveTab('mine');
  }, [sessionInterstitials, showToast]);

  const handleBuyPrestigeUpgrade = useCallback((upgradeId: string) => {
    soundEngine.playUpgrade();
    setState((prev) => {
      const next = buyPrestigeUpgrade(prev, upgradeId);
      gameRepository.save(next, Date.now());
      return next;
    });
  }, []);

  const handlePurchaseOffer = useCallback(
    (offerId: string) => {
      soundEngine.playClaim();
      setState((prev) => {
        const res = applyShopOffer(prev, offerId, Date.now());
        showToast(res.message);
        if (res.ok) gameRepository.save(res.state, Date.now());
        return res.state;
      });
    },
    [showToast]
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
    setState(fresh);
    setShowSettings(false);
    setActiveTab('mine');
    showToast('Game save reset');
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

  const claimableMissionsCount = useMemo(
    () =>
      MISSIONS.filter(
        (m) =>
          !state.claimedMissions.includes(m.id) &&
          getMissionProgress(state, m) >= m.target
      ).length,
    [state]
  );

  const canPrestige = calculatePrestigeTokensEarned(state) > 0;

  if (screen === 'title') {
    return (
      <TitleScreen
        hasSavedGame={initialLoad.restoredFromSave}
        userEmail={user?.email || null}
        onStart={handleStartGame}
        onSignIn={() => void handleSignIn()}
      />
    );
  }

  return (
    <div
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
        {activeTab === 'mine' && (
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
            onClaimQuest={(doubled) => {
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
                showToast(`Quest cleared: +${res.satGained} SAT & +${formatNumber(res.coinsGained)} Coins!`);
              }
            }}
            onWatchRewardedAd={(placement) =>
              setPendingAd({ mode: 'rewarded', placement })
            }
          />
        )}

        {activeTab === 'upgrades' && (
          <UpgradesExchangeView
            state={state}
            nowMs={nowMs}
            onUpgradeFloor={handleUpgradeFloor}
            onExchangeCrypto={handleExchangeCrypto}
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
          />
        )}

        {activeTab === 'empire' && (
          <EmpireView
            state={state}
            initialSubTab={empireSubTab}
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
            className="pointer-events-none fixed bottom-[68px] sm:bottom-[76px] left-1/2 -translate-x-1/2 z-40 px-3.5 py-2 max-w-[calc(100%-1.5rem)] bg-[#26201A] border-2 border-[#F5A623] text-[10px] sm:text-xs font-pixel font-bold text-[#FFE29A] shadow-lg text-center"
          >
            {toast}
          </div>
        )}
      </main>

      <BottomNavDock
        activeTab={activeTab}
        onSelectTab={(tab) => {
          soundEngine.playClick();
          setActiveTab(tab);
        }}
        claimableMissionsCount={claimableMissionsCount}
        hasActiveResearch={Boolean(state.activeResearch)}
        canPrestige={canPrestige}
        theme={state.settings.activeTheme}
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
          onReplayTutorial={handleReplayTutorial}
          appVersion={getInstalledAppVersion()}
          onCheckUpdates={() => void handleCheckUpdates()}
        />
      )}

      {apkUpdate && (
        <UpdateAvailableModal
          info={apkUpdate}
          onDownload={() => {
            launchApkUpdateDownload(apkUpdate.apkUrl);
            setApkUpdate(null);
          }}
          onClose={() => setApkUpdate(null)}
        />
      )}

      {showStats && <StatsModal state={state} onClose={() => setShowStats(false)} />}

      {showLeaderboard && (
        <LeaderboardModal
          isSignedIn={Boolean(user)}
          currentUid={user?.uid || null}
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
          onRequestWithdraw={(method, address) => {
            const now = Date.now();
            const res = requestSatWithdrawal(stateRef.current, method, address, now);
            showToast(res.message);
            if (!res.ok) return;
            setState(res.state);
            gameRepository.save(res.state, now);
            const lastReq = res.state.withdrawHistory[0];
            if (userRef.current?.emailVerified && lastReq) {
              const uid = userRef.current.uid;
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
          }}
        />
      )}

      {showTutorial &&
        !offlineReport &&
        !pendingAd &&
        !showSettings &&
        !showStats &&
        !showCashOut &&
        !showLeaderboard && (
          <TutorialOverlay
            stepIndex={tutorialStep}
            totalTaps={state.stats.totalTaps}
            totalUpgrades={state.stats.totalUpgradesBought}
            questIndex={state.questIndex}
            onChangeStep={setTutorialStep}
            onEnsureTab={(tab) => setActiveTab((curr) => (curr === tab ? curr : tab))}
            onComplete={() => finishTutorial(true)}
            onSkip={() => finishTutorial(false)}
          />
        )}
    </div>
  );
}
