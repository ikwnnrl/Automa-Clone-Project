/**
 * Type-safe wrapper around the preload bridge.
 *
 * Usage:
 *   const result = await ipc('system.ping', {});
 *   if ('__ipcError' in result) handleError(result);
 *   else useResponse(result);
 *
 * The function is generic over the channel name so payload + response are
 * type-checked against the IPC contract at compile time.
 */
import type {
  IpcChannelName,
  IpcRequest,
  IpcResponse,
  IpcErrorResponse,
} from '@automation/shared-types';

/**
 * Invoke a Main-side handler. Always returns a value — never throws —
 * so callers must check for `__ipcError` to handle failures.
 */
export async function ipc<C extends IpcChannelName>(
  channel: C,
  payload: IpcRequest<C>,
): Promise<IpcResponse<C> | IpcErrorResponse> {
  if (!window.ipc) {
    return {
      __ipcError: true,
      code: 'IPC_BRIDGE_MISSING',
      message: 'window.ipc is not available — preload may have failed to load.',
      recoverable: false,
    };
  }
  return window.ipc.invoke(channel, payload);
}

/**
 * Subscribe to a Main-pushed event. Returns unsubscribe function.
 * Used for streaming events like `run.progress`, `recorder.step`, etc.
 */
export function on(channel: string, listener: (payload: unknown) => void): () => void {
  if (!window.ipc) {
    return () => {};
  }
  return window.ipc.on(channel, listener);
}
