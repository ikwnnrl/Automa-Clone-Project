/**
 * Electron Main process entry point.
 *
 * Responsibilities (Phase 0 minimum):
 * - Create main BrowserWindow
 * - Wire preload bridge
 * - Register basic IPC handler (system.ping)
 * - Handle app lifecycle (ready, window-all-closed, activate)
 *
 * Future phases will add: scheduler, webhook server, sub-process supervisor,
 * tray, global shortcuts, auto-updater (see design.md).
 */
import { app, BrowserWindow, ipcMain, shell } from 'electron';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { registerIpcHandlers } from './ipc/router.js';
import { logger } from './infra/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// In dev mode, electron-vite injects ELECTRON_RENDERER_URL via env.
// In production, we load static index.html from the bundled renderer dist.
// Default electron-vite output layout is `out/{main,preload,renderer}` relative
// to the package root, so resolved paths look like ../preload/index.js from
// the bundled main entry.
const RENDERER_DEV_URL = process.env['ELECTRON_RENDERER_URL'];
const RENDERER_PROD_INDEX = join(__dirname, '../renderer/index.html');
const PRELOAD_PATH = join(__dirname, '../preload/index.js');

let mainWindow: BrowserWindow | null = null;

function createMainWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    title: 'Automation',
    backgroundColor: '#0b1020',
    webPreferences: {
      preload: PRELOAD_PATH,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false, // allow preload to use Node modules; restricted via contextBridge
    },
  });

  window.once('ready-to-show', () => window.show());

  // Open external URLs in user's default browser, not inside the app.
  window.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);
    return { action: 'deny' };
  });

  if (RENDERER_DEV_URL) {
    void window.loadURL(RENDERER_DEV_URL);
  } else {
    void window.loadFile(RENDERER_PROD_INDEX);
  }

  return window;
}

async function bootstrap(): Promise<void> {
  await app.whenReady();
  logger.info('app.ready', { version: app.getVersion(), platform: process.platform });

  registerIpcHandlers(ipcMain);

  mainWindow = createMainWindow();

  app.on('activate', () => {
    // macOS: re-create window when dock icon clicked & no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createMainWindow();
    }
  });
}

app.on('window-all-closed', () => {
  // On Windows/Linux: quit when all windows closed.
  // Future: minimize to tray instead (Req 17.7); for now keep simple.
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  logger.info('app.before-quit');
});

bootstrap().catch((error) => {
  logger.error('app.bootstrap.failed', { error: String(error) });
  app.exit(1);
});
