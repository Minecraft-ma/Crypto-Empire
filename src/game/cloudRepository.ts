import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  computeProgressScore,
  computeSaveChecksum,
  getUnlockedFloorCount,
  MAX_SAFE_COIN_VALUE,
  recoverCloudState,
  SAVE_VERSION,
} from './engine';
import type { GameState, WithdrawRequest } from './types';
import { sanitizeUsername } from './username';

export interface CloudLeaderboardRow {
  ownerId: string;
  displayName: string;
  level: number;
  lifetimeCoins: number;
  floorsUnlocked: number;
  prestigeCount: number;
}

export interface CloudWithdrawalDoc {
  id: string;
  ownerId: string;
  amountSat: number;
  amountEur: number;
  method: 'ZBD' | 'PayPal' | 'SEPA EUR' | 'Bitcoin';
  destination: string;
  status: 'pending_review' | 'paid' | 'rejected';
  createdAtMs: number;
}

export function classifyFirestoreError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error || '');
  const lower = raw.toLowerCase();
  if (lower.includes('quota exceeded')) return 'QUOTA EXCEEDED';
  if (lower.includes('permission-denied') || lower.includes('insufficient permissions')) {
    return 'PERMISSION ERROR';
  }
  if (lower.includes('offline') || lower.includes('network') || lower.includes('unavailable')) {
    return 'NETWORK ERROR';
  }
  return 'SYNC RETRY';
}

function sanitizeDisplayName(name: string | null | undefined, fallback: string = 'Miner'): string {
  const cleaned = sanitizeUsername(name || fallback);
  return cleaned.length > 0 ? cleaned : fallback;
}

export async function ensureUserProfile(user: User, preferredName?: string): Promise<void> {
  if (!user.email || !user.emailVerified) return;
  const userPath = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName: sanitizeDisplayName(preferredName || user.displayName || user.email.split('@')[0]),
        email: user.email.slice(0, 160),
        role: 'player',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function updateUserProfileDisplayName(uid: string, displayName: string): Promise<void> {
  const userPath = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    await updateDoc(ref, {
      displayName: sanitizeDisplayName(displayName, 'Miner'),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export interface LoadedCloudSaveMeta {
  state: GameState;
  rawVersion: number;
  wipedForUpdate: boolean;
}

async function loadCloudSlotWithMeta(
  uid: string,
  saveId: 'main' | 'backup'
): Promise<LoadedCloudSaveMeta | null> {
  const savePath = `users/${uid}/saves/${saveId}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'saves', saveId));
    if (!snap.exists()) return null;
    const data = snap.data();
    const recovered = recoverCloudState(data.stateData, String(data.checksum || ''));
    if (!recovered) return null;
    const docVersion = Number.isFinite(Number(data.version))
      ? Math.floor(Number(data.version))
      : recovered.rawVersion;
    const rawVersion = Math.min(docVersion, recovered.rawVersion);
    return {
      state: recovered.state,
      rawVersion,
      wipedForUpdate: recovered.wipedForUpdate || rawVersion < SAVE_VERSION,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, savePath);
  }
}

export async function loadCloudSaveWithMeta(uid: string): Promise<LoadedCloudSaveMeta | null> {
  const mainMeta = await loadCloudSlotWithMeta(uid, 'main');
  if (mainMeta) return mainMeta;
  // Automatic fallback to backup slot if main save was ever missing/corrupted
  try {
    return await loadCloudSlotWithMeta(uid, 'backup');
  } catch {
    return null;
  }
}

export async function loadCloudSave(uid: string): Promise<GameState | null> {
  const meta = await loadCloudSaveWithMeta(uid);
  return meta ? meta.state : null;
}

function stripUndefined<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}

export interface SaveToCloudResult {
  saved: boolean;
  reason?: 'cloud_newer';
}

export async function saveToCloud(
  uid: string,
  state: GameState,
  options?: { allowOverwriteLower?: boolean; saveId?: 'main' | 'backup' }
): Promise<SaveToCloudResult> {
  const saveId = options?.saveId || 'main';
  const allowOverwriteLower = Boolean(options?.allowOverwriteLower);
  const savePath = `users/${uid}/saves/${saveId}`;
  const ref = doc(db, 'users', uid, 'saves', saveId);
  const checksum = computeSaveChecksum(state);
  const floorsUnlocked = Math.min(20, Math.max(1, getUnlockedFloorCount(state)));
  const cleanState = stripUndefined({
    ...state,
    coins: Math.min(MAX_SAFE_COIN_VALUE, Math.max(0, state.coins)),
    lifetimeCoins: Math.min(MAX_SAFE_COIN_VALUE, Math.max(0, state.lifetimeCoins)),
    gems: Math.min(1_000_000_000, Math.max(0, state.gems)),
    satPoints: Math.min(1_000_000_000, Math.max(0, state.satPoints)),
  });

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        version: Math.min(100, Math.max(1, Math.floor(state.version || 1))),
        checksum: checksum.slice(0, 64),
        coins: cleanState.coins,
        lifetimeCoins: cleanState.lifetimeCoins,
        gems: cleanState.gems,
        satPoints: cleanState.satPoints,
        level: Math.min(10_000, Math.max(1, Math.floor(state.level || 1))),
        floorsUnlocked,
        stateData: cleanState,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { saved: true };
    }

    // Anti-wipe guard: never silently overwrite a richer same-version cloud save with a blank/starter save.
    // Intentionally allows upgrading an older schema version (< SAVE_VERSION) to the new SAVE_VERSION.
    if (saveId === 'main' && !allowOverwriteLower) {
      const existingData = snap.data();
      const existingVersion = Number.isFinite(Number(existingData.version))
        ? Math.floor(Number(existingData.version))
        : 1;
      const incomingVersion = Math.min(100, Math.max(1, Math.floor(state.version || 1)));
      const isSchemaUpgrade = existingVersion < SAVE_VERSION && incomingVersion >= SAVE_VERSION;
      if (!isSchemaUpgrade) {
        const recovered = recoverCloudState(existingData.stateData, String(existingData.checksum || ''));
        if (recovered) {
          const existingScore = computeProgressScore(recovered.state);
          const incomingScore = computeProgressScore(cleanState);
          if (existingScore > incomingScore + 1000) {
            return { saved: false, reason: 'cloud_newer' };
          }
        }
      }
    }

    await updateDoc(ref, {
      version: Math.min(100, Math.max(1, Math.floor(state.version || 1))),
      checksum: checksum.slice(0, 64),
      coins: cleanState.coins,
      lifetimeCoins: cleanState.lifetimeCoins,
      gems: cleanState.gems,
      satPoints: cleanState.satPoints,
      level: Math.min(10_000, Math.max(1, Math.floor(state.level || 1))),
      floorsUnlocked,
      stateData: cleanState,
      updatedAt: serverTimestamp(),
    });
    return { saved: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, savePath);
  }
}

export async function backupCloudSave(uid: string, state: GameState): Promise<void> {
  await saveToCloud(uid, state, { saveId: 'backup', allowOverwriteLower: true });
}

export async function syncLeaderboardEntry(
  uid: string,
  displayName: string,
  state: GameState
): Promise<void> {
  const lbPath = `leaderboard/${uid}`;
  const ref = doc(db, 'leaderboard', uid);
  const payload = {
    displayName: sanitizeDisplayName(displayName, 'Miner'),
    level: Math.min(10_000, Math.max(1, Math.floor(state.level || 1))),
    lifetimeCoins: Math.min(MAX_SAFE_COIN_VALUE, Math.max(0, state.lifetimeCoins)),
    floorsUnlocked: Math.min(20, Math.max(1, getUnlockedFloorCount(state))),
    prestigeCount: Math.min(100_000, Math.max(0, Math.floor(state.stats.totalPrestigeCount || 0))),
    isPublic: true,
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, lbPath);
  }
}

export async function fetchLeaderboard(maxRows: number = 20): Promise<CloudLeaderboardRow[]> {
  const lbPath = 'leaderboard';
  try {
    const q = query(
      collection(db, lbPath),
      where('isPublic', '==', true),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          ownerId: String(data.ownerId || d.id),
          displayName: String(data.displayName || 'Miner'),
          level: Number(data.level || 1),
          lifetimeCoins: Number(data.lifetimeCoins || 0),
          floorsUnlocked: Number(data.floorsUnlocked || 1),
          prestigeCount: Number(data.prestigeCount || 0),
        };
      })
      .sort((a, b) => b.lifetimeCoins - a.lifetimeCoins)
      .slice(0, Math.min(50, Math.max(1, maxRows)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, lbPath);
  }
}

export async function createCloudWithdrawalRequest(
  uid: string,
  method: WithdrawRequest['method'],
  destination: string,
  amountSat: number,
  amountEur: number
): Promise<string> {
  const cleanId = `wd_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const docPath = `withdrawals/${cleanId}`;
  try {
    await setDoc(doc(db, 'withdrawals', cleanId), {
      ownerId: uid,
      amountSat: Math.floor(amountSat),
      amountEur: Number(amountEur.toFixed(4)),
      method,
      destination: destination.trim().slice(0, 160),
      status: 'pending_review',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return cleanId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function fetchUserWithdrawals(uid: string): Promise<CloudWithdrawalDoc[]> {
  const colPath = 'withdrawals';
  try {
    const q = query(
      collection(db, colPath),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        const ts = data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now();
        return {
          id: d.id,
          ownerId: String(data.ownerId),
          amountSat: Number(data.amountSat || 0),
          amountEur: Number(data.amountEur || 0),
          method: data.method as CloudWithdrawalDoc['method'],
          destination: String(data.destination || ''),
          status: (data.status || 'pending_review') as CloudWithdrawalDoc['status'],
          createdAtMs: ts,
        };
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs)
      .slice(0, 20);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}
