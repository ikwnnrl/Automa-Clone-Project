import { describe, it, expect } from 'vitest';
import { IPC_CONTRACT, isIpcError } from './ipc-contract.js';

describe('ipc-contract', () => {
  it('exposes system.ping schema', () => {
    expect(IPC_CONTRACT['system.ping']).toBeDefined();
    expect(IPC_CONTRACT['system.ping'].request).toBeDefined();
    expect(IPC_CONTRACT['system.ping'].response).toBeDefined();
  });

  it('validates empty ping request', () => {
    const result = IPC_CONTRACT['system.ping'].request.safeParse({});
    expect(result.success).toBe(true);
  });

  it('rejects ping request with extra fields', () => {
    const result = IPC_CONTRACT['system.ping'].request.safeParse({ unexpected: true });
    expect(result.success).toBe(false);
  });

  it('isIpcError detects error response shape', () => {
    expect(isIpcError({ __ipcError: true, code: 'X', message: 'm', recoverable: true })).toBe(true);
    expect(isIpcError({ pong: true })).toBe(false);
    expect(isIpcError(null)).toBe(false);
  });
});
