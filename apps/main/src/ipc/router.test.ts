import { describe, it, expect } from 'vitest';
import { __handlersForTesting } from './router.js';

// Minimal sanity tests. Full IPC integration tests in Phase 1 once
// repositories + services exist.

describe('ipc router', () => {
  it('has a handlers map', () => {
    expect(__handlersForTesting).toBeInstanceOf(Map);
  });
});
