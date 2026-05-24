import type { Config } from 'tailwindcss';
import { resolve } from 'node:path';

/**
 * Tailwind CSS configuration.
 *
 * Theme variables defined in `src/styles/global.css` and switched at runtime
 * via the `data-theme="light"|"dark"` attribute on <html>.
 */
const config: Config = {
  content: [
    resolve(__dirname, './index.html'),
    resolve(__dirname, './src/**/*.{ts,tsx}'),
  ],
  darkMode: ['class', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        // Block output handle palette (per design.md Req 1.11)
        handle: {
          success: '#22c55e',
          error: '#ef4444',
          true: '#3b82f6',
          false: '#6b7280',
          iterate: '#a855f7',
          done: '#15803d',
          try: '#22c55e',
          catch: '#f97316',
          case: '#60a5fa',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Menlo', 'monospace'],
      },
    },
  },
  plugins: [],
};

export default config;
