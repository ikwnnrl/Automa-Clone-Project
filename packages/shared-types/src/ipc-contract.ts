/**
 * IPC contract — single source of truth for channel definitions.
 *
 * Each channel has:
 * - `request`: Zod schema for the request payload (validated in Main)
 * - `response`: Zod schema for the response (used in tests and codegen)
 *
 * The renderer-side client (`window.ipc.<channel>(payload)`) and Main-side
 * router both derive their types from this object, so a mismatch between
 * either side is a compile error.
 *
 * As phases progress, new channels are appended here. The contract is the
 * "API surface" of the Main process to the Renderer.
 */
import { z } from 'zod';

// ============================================================
// Channel: system.ping (Phase 0 sanity check)
// ============================================================
const systemPingRequest = z.object({}).strict();
const systemPingResponse = z.object({
  pong: z.literal(true),
  version: z.string(),
  electronVersion: z.string(),
  platform: z.string(),
  timestamp: z.string(),
});

// ============================================================
// Channel: system.log (renderer forwards console output to Main logger)
// ============================================================
const systemLogRequest = z.object({
  level: z.enum(['debug', 'info', 'warn', 'error']),
  message: z.string(),
  meta: z.record(z.unknown()).optional(),
});
const systemLogResponse = z.object({ ok: z.literal(true) });

// ============================================================
// Aggregated contract
// ============================================================
export const IPC_CONTRACT = {
  'system.ping': {
    request: systemPingRequest,
    response: systemPingResponse,
  },
  'system.log': {
    request: systemLogRequest,
    response: systemLogResponse,
  },
} as const;

export type IpcContract = typeof IPC_CONTRACT;
export type IpcChannelName = keyof IpcContract;

export type IpcRequest<C extends IpcChannelName> = z.infer<IpcContract[C]['request']>;
export type IpcResponse<C extends IpcChannelName> = z.infer<IpcContract[C]['response']>;

// IpcErrorResponse mirrors the shape main returns when handler throws.
// Renderer client checks `__ipcError` to differentiate from success payload.
export interface IpcErrorResponse {
  __ipcError: true;
  code: string;
  message: string;
  recoverable: boolean;
}

export function isIpcError(value: unknown): value is IpcErrorResponse {
  return (
    typeof value === 'object' &&
    value !== null &&
    '__ipcError' in value &&
    (value as { __ipcError: unknown }).__ipcError === true
  );
}
