/**
 * IPC router — central dispatcher for all Renderer→Main calls.
 *
 * Pattern:
 * - Each channel is registered via `register(channel, requestSchema, handler)`.
 * - Request payload validated with Zod before invoking handler.
 * - Handler returns either result (success) or throws AutomationError (failure).
 * - Errors are serialized to a stable IpcErrorResponse shape so the renderer
 *   can render user-friendly messages.
 *
 * Type-safety:
 * - Channel names + payload shapes come from `@automation/shared-types/ipc-contract`.
 * - Per-channel `register<C>(...)` is fully typed.
 * - Internally, registrations are stored as type-erased `AnyHandler` (the
 *   contravariance of handlers makes a single covariant union impractical;
 *   we trade compile-time precision INSIDE the registry for end-to-end safety
 *   AT the registration sites).
 *
 * Phase 0 ships only `system.ping` to verify the bridge end-to-end.
 * Real domain handlers added in Phase 1+ (workflow.*, run.*, etc.).
 */
import { app, type IpcMain, type IpcMainInvokeEvent } from 'electron';
import { type ZodTypeAny } from 'zod';
import {
  IPC_CONTRACT,
  type IpcChannelName,
  type IpcRequest,
  type IpcResponse,
} from '@automation/shared-types';
import { logger } from '../infra/logger.js';

type Handler<C extends IpcChannelName> = (
  request: IpcRequest<C>,
  event: IpcMainInvokeEvent,
) => Promise<IpcResponse<C>> | IpcResponse<C>;

// Type-erased handler entry stored in the registry. Conversion at the
// boundary is safe because we always validate request with the matching
// schema before invoking, and Electron's invoke contract is unknown→unknown.
type AnyHandler = (request: unknown, event: IpcMainInvokeEvent) => Promise<unknown> | unknown;

interface RegistryEntry {
  schema: ZodTypeAny;
  handler: AnyHandler;
}

interface IpcErrorResponse {
  __ipcError: true;
  code: string;
  message: string;
  recoverable: boolean;
}

const handlers = new Map<IpcChannelName, RegistryEntry>();

/**
 * Register a typed handler for an IPC channel.
 * Idempotent during dev HMR — re-registering replaces the previous handler.
 */
export function register<C extends IpcChannelName>(
  channel: C,
  schema: ZodTypeAny,
  handler: Handler<C>,
): void {
  handlers.set(channel, {
    schema,
    handler: handler as unknown as AnyHandler,
  });
}

/**
 * Wire all registered handlers to the actual ipcMain instance.
 * Called once at app boot.
 */
export function registerIpcHandlers(ipc: IpcMain): void {
  registerCoreHandlers();

  for (const [channel, { schema, handler }] of handlers.entries()) {
    ipc.handle(channel, async (event, rawRequest: unknown) => {
      const startedAt = Date.now();

      const parsed = schema.safeParse(rawRequest);
      if (!parsed.success) {
        logger.warn('ipc.invalid-request', { channel, issues: parsed.error.issues });
        return errorResponse('IPC_INVALID_REQUEST', parsed.error.message);
      }

      try {
        const result = await handler(parsed.data, event);
        const durationMs = Date.now() - startedAt;
        logger.debug('ipc.handled', { channel, durationMs });
        return result;
      } catch (error) {
        const durationMs = Date.now() - startedAt;
        logger.error('ipc.handler.failed', {
          channel,
          durationMs,
          error: error instanceof Error ? error.message : String(error),
        });
        const code =
          error instanceof Error && 'code' in error
            ? String((error as { code: unknown }).code)
            : 'IPC_HANDLER_ERROR';
        return errorResponse(code, error instanceof Error ? error.message : String(error));
      }
    });
  }

  logger.info('ipc.router.ready', { channelCount: handlers.size });
}

function errorResponse(code: string, message: string): IpcErrorResponse {
  return { __ipcError: true, code, message, recoverable: true };
}

/**
 * Core handlers always available — used for connectivity testing
 * and surfacing app metadata to the renderer at startup.
 */
function registerCoreHandlers(): void {
  register('system.ping', IPC_CONTRACT['system.ping'].request, () => ({
    pong: true as const,
    version: app.getVersion(),
    electronVersion: process.versions.electron ?? 'unknown',
    platform: process.platform,
    timestamp: new Date().toISOString(),
  }));

  register('system.log', IPC_CONTRACT['system.log'].request, (req) => {
    logger.log(req.level, `[renderer] ${req.message}`, req.meta ?? {});
    return { ok: true as const };
  });
}

// Re-export for tests
export { handlers as __handlersForTesting };
