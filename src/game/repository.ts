import { createInitialState, validateSaveEnvelope, wrapSaveEnvelope } from './engine';
import type { GameState, HubTransaction, SaveEnvelope } from './types';

const STORAGE_KEY = 'crypto_empire_save_v1';

export interface GameRepository {
  load(): { state: GameState; restoredFromSave: boolean; tamperWarning: string | null };
  save(state: GameState, nowMs?: number): boolean;
  reset(): GameState;
  exportJson(state: GameState): string;
}

export interface RewardRepository {
  getBalance(state: GameState): number;
  getHistory(state: GameState): HubTransaction[];
  isBackendConfigured(): boolean;
}

export class LocalGameRepository implements GameRepository {
  load(): { state: GameState; restoredFromSave: boolean; tamperWarning: string | null } {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return { state: createInitialState(), restoredFromSave: false, tamperWarning: null };
      }
      const parsed: unknown = JSON.parse(raw);
      const result = validateSaveEnvelope(parsed);
      if (!result.valid || !result.state) {
        return {
          state: createInitialState(),
          restoredFromSave: false,
          tamperWarning: result.reason || 'Previous save could not be verified. Starting fresh.',
        };
      }
      return { state: result.state, restoredFromSave: true, tamperWarning: null };
    } catch {
      return { state: createInitialState(), restoredFromSave: false, tamperWarning: null };
    }
  }

  save(state: GameState, nowMs: number = Date.now()): boolean {
    try {
      const envelope: SaveEnvelope = wrapSaveEnvelope(state, nowMs);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
      return true;
    } catch {
      return false;
    }
  }

  reset(): GameState {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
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
