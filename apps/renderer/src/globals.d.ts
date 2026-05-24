/// <reference types="vite/client" />

import type { IpcBridge } from '@automation/preload';

declare global {
  interface Window {
    ipc: IpcBridge;
  }
}

export {};
