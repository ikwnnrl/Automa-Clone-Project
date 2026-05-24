import '@testing-library/jest-dom/vitest';
import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';

afterEach(() => {
  cleanup();
});

// Default stub for window.ipc — individual tests can override per-case.
if (typeof window !== 'undefined' && !window.ipc) {
  Object.defineProperty(window, 'ipc', {
    configurable: true,
    writable: true,
    value: {
      invoke: vi.fn().mockResolvedValue({ pong: true, version: 'test', electronVersion: 'test', platform: 'test', timestamp: 'test' }),
      on: vi.fn().mockReturnValue(() => {}),
    },
  });
}
