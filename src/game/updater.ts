interface AndroidUpdaterBridge {
  isAvailable?: () => boolean;
  getVersionCode?: () => number;
  getVersionName?: () => string;
  checkForUpdate?: (manifestUrl: string, requestId: string) => void;
  openUpdateUrl?: (apkUrl: string) => void;
}

export interface ApkUpdateInfo {
  hasUpdate: boolean;
  currentVersion: string;
  remoteVersion: string;
  apkUrl: string;
  notes?: string;
  error?: string;
}

export type UpdateCheckStatus =
  | 'idle'
  | 'checking'
  | 'up_to_date'
  | 'update_available'
  | 'error'
  | 'web_auto';

export interface UpdateCheckState {
  status: UpdateCheckStatus;
  checkedAtMs: number | null;
  message: string | null;
  updateInfo: ApkUpdateInfo | null;
}

const DEFAULT_REPO = import.meta.env.VITE_GITHUB_REPO || 'Minecraft-ma/Crypto-Empire';
export const WEB_APP_VERSION = import.meta.env.VITE_APP_VERSION || '1.1.0';
export const APK_VERSION_MANIFEST_URL = `https://github.com/${DEFAULT_REPO}/releases/download/apk-latest/version.json`;

function getBridge(): AndroidUpdaterBridge | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { AndroidUpdater?: AndroidUpdaterBridge }).AndroidUpdater;
}

export function isNativeAndroidUpdaterAvailable(): boolean {
  return Boolean(getBridge()?.isAvailable?.());
}

export function getInstalledAppVersion(): string {
  const bridge = getBridge();
  if (bridge?.isAvailable?.() && bridge.getVersionName) {
    return bridge.getVersionName() || WEB_APP_VERSION;
  }
  return WEB_APP_VERSION;
}

export function checkForApkUpdate(): Promise<ApkUpdateInfo> {
  const bridge = getBridge();
  const currentVersion = getInstalledAppVersion();

  if (!bridge?.isAvailable?.() || !bridge.checkForUpdate) {
    return Promise.resolve({
      hasUpdate: false,
      currentVersion,
      remoteVersion: currentVersion,
      apkUrl: '',
    });
  }

  return new Promise((resolve) => {
    const win = window as unknown as {
      __onNativeUpdateResult?: (
        id: string,
        hasUpdate: boolean,
        versionName: string,
        apkUrl: string,
        error: string,
        notes?: string
      ) => void;
      __nativeUpdateCallbacks?: Record<string, (info: ApkUpdateInfo) => void>;
    };

    const requestId = `upd_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    if (!win.__nativeUpdateCallbacks) win.__nativeUpdateCallbacks = {};

    const timer = window.setTimeout(() => {
      if (win.__nativeUpdateCallbacks?.[requestId]) {
        delete win.__nativeUpdateCallbacks[requestId];
        resolve({
          hasUpdate: false,
          currentVersion,
          remoteVersion: currentVersion,
          apkUrl: '',
          error: 'Timeout (7s) — vérifie ta connexion Internet.',
        });
      }
    }, 7000);

    win.__nativeUpdateCallbacks[requestId] = (info) => {
      window.clearTimeout(timer);
      resolve(info);
    };

    if (!win.__onNativeUpdateResult) {
      win.__onNativeUpdateResult = (
        id: string,
        hasUpdate: boolean,
        versionName: string,
        apkUrl: string,
        error: string,
        notes?: string
      ) => {
        const cb = win.__nativeUpdateCallbacks?.[id];
        if (cb && win.__nativeUpdateCallbacks) {
          delete win.__nativeUpdateCallbacks[id];
          cb({
            hasUpdate,
            currentVersion: getInstalledAppVersion(),
            remoteVersion: versionName || currentVersion,
            apkUrl: apkUrl || '',
            notes: notes || undefined,
            error: error || undefined,
          });
        }
      };
    }

    bridge.checkForUpdate!(APK_VERSION_MANIFEST_URL, requestId);
  });
}

export function launchApkUpdateDownload(apkUrl: string): boolean {
  const bridge = getBridge();
  if (!bridge?.openUpdateUrl || !apkUrl.startsWith('https://')) return false;
  bridge.openUpdateUrl(apkUrl);
  return true;
}

export async function triggerWebPwaUpdateCheck(): Promise<{
  status: 'updated' | 'up_to_date' | 'unsupported' | 'error';
  detail?: string;
}> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return { status: 'unsupported' };
  }
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return { status: 'unsupported' };
    await reg.update();

    if (reg.waiting) {
      reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      return { status: 'updated' };
    }
    if (reg.installing) {
      await new Promise<void>((resolve) => {
        const sw = reg.installing!;
        const timeout = window.setTimeout(resolve, 4000);
        sw.addEventListener('statechange', () => {
          if (sw.state === 'installed' || sw.state === 'activated' || sw.state === 'redundant') {
            window.clearTimeout(timeout);
            resolve();
          }
        });
      });
      const refreshed = await navigator.serviceWorker.getRegistration();
      if (refreshed?.waiting) {
        refreshed.waiting.postMessage({ type: 'SKIP_WAITING' });
        return { status: 'updated' };
      }
      return { status: 'updated' };
    }
    return { status: 'up_to_date' };
  } catch (err) {
    return {
      status: 'error',
      detail: err instanceof Error ? err.message : 'Network error',
    };
  }
}
