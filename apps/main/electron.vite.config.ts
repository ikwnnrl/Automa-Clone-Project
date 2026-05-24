import { defineConfig, externalizeDepsPlugin } from 'electron-vite';
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';

/**
 * Electron-vite config — uses the package's default conventions:
 *   out/main/index.js    (Electron Main entry)
 *   out/preload/index.js (preload bridge)
 *   out/renderer/        (React app)
 *
 * Each section sets its own `entry` because our preload + renderer live in
 * sibling workspace packages (apps/preload, apps/renderer), not under apps/main.
 */
export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    build: {
      lib: {
        entry: resolve(__dirname, 'src/index.ts'),
        formats: ['es'],
      },
      rollupOptions: {
        external: ['electron'],
      },
    },
    resolve: {
      alias: {
        '@main': resolve(__dirname, 'src'),
      },
    },
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    build: {
      lib: {
        entry: resolve(__dirname, '../preload/src/index.ts'),
        formats: ['es'],
      },
    },
  },
  renderer: {
    root: resolve(__dirname, '../renderer'),
    plugins: [react()],
    build: {
      rollupOptions: {
        input: {
          index: resolve(__dirname, '../renderer/index.html'),
        },
      },
    },
    resolve: {
      alias: {
        '@renderer': resolve(__dirname, '../renderer/src'),
      },
    },
    server: {
      port: 5173,
      strictPort: true,
    },
  },
});
