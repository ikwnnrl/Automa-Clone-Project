/**
 * Vitest setup for Main process tests.
 *
 * Electron isn't available outside the Electron runtime, so we mock its
 * surface area used by the modules under test (app, BrowserWindow, ipcMain,
 * shell). Tests should not rely on actual Electron behavior — that is
 * covered by E2E tests in Phase 9.
 */
import { vi } from 'vitest';

vi.mock('electron', () => {
  return {
    app: {
      getVersion: () => '0.0.0-test',
      getPath: () => '.',
      whenReady: () => Promise.resolve(),
      on: () => {},
      quit: () => {},
      exit: () => {},
      isPackaged: false,
    },
    BrowserWindow: class {
      webContents = { setWindowOpenHandler: () => {} };
      once() {}
      loadURL() {}
      loadFile() {}
      static getAllWindows = () => [];
    },
    ipcMain: {
      handle: () => {},
      on: () => {},
    },
    shell: {
      openExternal: () => Promise.resolve(),
    },
    contextBridge: {
      exposeInMainWorld: () => {},
    },
    ipcRenderer: {
      invoke: () => Promise.resolve({}),
      on: () => {},
      removeListener: () => {},
    },
  };
});
