/**
 * Session store — global ephemeral state for the active app session.
 *
 * Phase 0: only tracks vault lock state and last system.ping result.
 * Future phases will add: master password unlock state, current user prefs,
 * active run IDs, recorder mode, etc.
 */
import { create } from 'zustand';

interface PingResult {
  pong: boolean;
  version: string;
  electronVersion: string;
  platform: string;
  timestamp: string;
}

interface SessionState {
  vaultLocked: boolean;
  lastPing: PingResult | null;
  setVaultLocked: (locked: boolean) => void;
  setLastPing: (ping: PingResult | null) => void;
}

export const useSessionStore = create<SessionState>((set) => ({
  vaultLocked: true, // start locked until user unlocks (Phase 5)
  lastPing: null,
  setVaultLocked: (locked) => set({ vaultLocked: locked }),
  setLastPing: (ping) => set({ lastPing: ping }),
}));
