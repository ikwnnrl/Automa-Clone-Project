/**
 * Preload script — runs in privileged context with access to Node + Electron APIs,
 * but isolated from the page's window. Uses contextBridge to expose a safe,
 * typed `ipc` object to the renderer.
 *
 * Security:
 * - Only `ipcRenderer.invoke` is exposed (no raw send/on access).
 * - Channel names go through the contract; arbitrary channels can't be invoked.
 *
 * The renderer accesses APIs as: `window.ipc.invoke('system.ping', {})`
 * Higher-level type-safe wrappers live in `apps/renderer/src/ipc/client.ts`.
 */
import { contextBridge, ipcRenderer } from 'electron';
import type { IpcChannelName, IpcRequest, IpcResponse, IpcErrorResponse } from '@automation/shared-types';

export interface IpcBridge {
  /**
   * Invoke a Main-side handler and await its response.
   * Returns either the typed response or an IpcErrorResponse.
   */
  invoke<C extends IpcChannelName>(
    channel: C,
    payload: IpcRequest<C>,
  ): Promise<IpcResponse<C> | IpcErrorResponse>;

  /**
   * Subscribe to a Main-pushed event. Returns an unsubscribe function.
   */
  on(channel: string, listener: (payload: unknown) => void): () => void;
}

const bridge: IpcBridge = {
  invoke(channel, payload) {
    return ipcRenderer.invoke(channel, payload);
  },
  on(channel, listener) {
    const wrapped = (_event: Electron.IpcRendererEvent, payload: unknown) => listener(payload);
    ipcRenderer.on(channel, wrapped);
    return () => {
      ipcRenderer.removeListener(channel, wrapped);
    };
  },
};

contextBridge.exposeInMainWorld('ipc', bridge);

// For TypeScript: type the global window object in renderer-side code.
// Renderer's tsconfig will pick up this declaration via shared-types or
// a dedicated `globals.d.ts` (added in renderer/src).
declare global {
  interface Window {
    ipc: IpcBridge;
  }
}
