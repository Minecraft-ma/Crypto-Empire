import { createInitialState, validateSaveEnvelope, wrapSaveEnvelope } from './engine';
import type { GameState, HubTransaction, SaveEnvelope } from './types';

const STORAGE_KEY = 'crypto_empire_save_v1';
const BACKUP_STORAGE_KEY = 'crypto_empire_save_backup_v1';

export interface GameRepository {
  load(): {
    state: GameState;
    restoredFromSave: boolean;
    tamperWarning: string | null;
    wipedForUpdate?: boolean;
  };
  save(state: GameState, nowMs?: number, forceBackup?: boolean): boolean;
  reset(): GameState;
  exportJson(state: GameState): string;
  importJson(rawJson: string): { ok: boolean; state?: GameState; error?: string };
}

export interface RewardRepository {
  getBalance(state: GameState): number;
  getHistory(state: GameState): HubTransaction[];
  isBackendConfigured(): boolean;
}

export class LocalGameRepository implements GameRepository {
  private tryReadKey(key: string): {
    state: GameState | null;
    reason?: string;
    wipedForUpdate?: boolean;
  } {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return { state: null };
      const parsed: unknown = JSON.parse(raw);
      const result = validateSaveEnvelope(parsed);
      if (result.valid && result.state) {
        return { state: result.state, wipedForUpdate: Boolean(result.wipedForUpdate) };
      }
      return { state: null, reason: result.reason };
    } catch {
      return { state: null, reason: 'Corrupted save data' };
    }
  }

  load(): {
    state: GameState;
    restoredFromSave: boolean;
    tamperWarning: string | null;
    wipedForUpdate?: boolean;
  } {
    const primary = this.tryReadKey(STORAGE_KEY);
    if (primary.state) {
      if (primary.wipedForUpdate) {
        // Persist migrated v2 state immediately to both primary and backup slots so wipe runs only once
        this.save(primary.state, primary.state.lastSavedAt || Date.now(), true);
        return {
          state: primary.state,
          restoredFromSave: false,
          tamperWarning: null,
          wipedForUpdate: true,
        };
      }
      return {
        state: primary.state,
        restoredFromSave: true,
        tamperWarning: null,
        wipedForUpdate: false,
      };
    }

    // Automatic recovery from redundant backup slot if primary save was wiped/corrupted
    const backup = this.tryReadKey(BACKUP_STORAGE_KEY);
    if (backup.state) {
      this.save(backup.state, backup.state.lastSavedAt || Date.now(), Boolean(backup.wipedForUpdate));
      if (backup.wipedForUpdate) {
        return {
          state: backup.state,
          restoredFromSave: false,
          tamperWarning: null,
          wipedForUpdate: true,
        };
      }
      return {
        state: backup.state,
        restoredFromSave: true,
        tamperWarning: 'Primary save recovered from backup.',
        wipedForUpdate: false,
      };
    }

    return {
      state: createInitialState(),
      restoredFromSave: false,
      tamperWarning: primary.reason || null,
      wipedForUpdate: false,
    };
  }

  save(state: GameState, nowMs: number = Date.now(), forceBackup: boolean = false): boolean {
    try {
      const envelope: SaveEnvelope = wrapSaveEnvelope(state, nowMs);
      const serialized = JSON.stringify(envelope);
      window.localStorage.setItem(STORAGE_KEY, serialized);
      // Keep a mirrored backup whenever player has real progress (or when migrating schema)
      if (
        forceBackup ||
        state.lifetimeCoins > 10 ||
        state.stats.totalTaps > 0 ||
        state.lifetimeSatEarned > 0
      ) {
        window.localStorage.setItem(BACKUP_STORAGE_KEY, serialized);
      }
      return true;
    } catch {
      return false;
    }
  }

  reset(): GameState {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem(BACKUP_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    const fresh = createInitialState();
    this.save(fresh);
    return fresh;
  }

  exportJson(state: GameState): string {
    return JSON.stringify(wrapSaveEnvelope(state), null, 2);
  }

  importJson(rawJson: string): { ok: boolean; state?: GameState; error?: string } {
    try {
      const parsed: unknown = JSON.parse(rawJson);
      const result = validateSaveEnvelope(parsed);
      if (!result.valid || !result.state) {
        return { ok: false, error: result.reason || 'Invalid backup file' };
      }
      this.save(result.state, Date.now());
      return { ok: true, state: result.state };
    } catch {
      return { ok: false, error: 'Could not read JSON backup file' };
    }
  }
}

export class LocalVirtualRewardRepository implements RewardRepository {
  getBalance(state: GameState): number {
    return state.hubPoints;
  }

  getHistory(state: GameState): HubTransaction[] {
    return state.hubHistory;
  }

  isBackendConfigured(): boolean {
    return false;
  }
}

export const gameRepository: GameRepository = new LocalGameRepository();
export const rewardRepository: RewardRepository = new LocalVirtualRewardRepository();
