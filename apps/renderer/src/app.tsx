/**
 * App shell — Phase 0 placeholder.
 *
 * Renders a smoke-test card that exercises the IPC bridge: a button that
 * invokes `system.ping` on Main and shows the response. This proves the
 * end-to-end wiring (renderer → preload → main → router → handler).
 *
 * Will be replaced by the real layout (sidebar + routes) in Phase 1.
 */
import { useState } from 'react';
import { useSessionStore } from './stores/session-store.js';
import { ipc } from './ipc/client.js';

interface PingResult {
  pong: boolean;
  version: string;
  electronVersion: string;
  platform: string;
  timestamp: string;
}

export function App(): JSX.Element {
  const setLastPing = useSessionStore((s) => s.setLastPing);
  const lastPing = useSessionStore((s) => s.lastPing);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handlePing(): Promise<void> {
    setBusy(true);
    setError(null);
    const result = await ipc('system.ping', {});
    setBusy(false);
    if ('__ipcError' in result) {
      setError(`${result.code}: ${result.message}`);
      return;
    }
    setLastPing(result as PingResult);
  }

  return (
    <main className="grid h-full place-items-center p-8">
      <div className="w-full max-w-md rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--bg-elevated))] p-8 shadow-xl">
        <header className="mb-6">
          <h1 className="text-2xl font-semibold tracking-tight">Automation</h1>
          <p className="mt-1 text-sm text-[hsl(var(--fg-muted))]">
            Phase 0 — Foundation smoke test
          </p>
        </header>

        <button
          type="button"
          onClick={handlePing}
          disabled={busy}
          className="w-full rounded-lg bg-[hsl(var(--primary))] px-4 py-2.5 font-medium text-[hsl(var(--primary-fg))] transition hover:opacity-90 disabled:opacity-50"
        >
          {busy ? 'Pinging…' : 'Ping Main process'}
        </button>

        {error ? (
          <div className="mt-4 rounded-lg border border-[hsl(var(--danger))] bg-[hsl(var(--danger))/10] p-3 text-sm text-[hsl(var(--danger))]">
            {error}
          </div>
        ) : null}

        {lastPing ? (
          <dl className="mt-6 space-y-2 text-sm">
            <Row label="App version" value={lastPing.version} />
            <Row label="Electron" value={lastPing.electronVersion} />
            <Row label="Platform" value={lastPing.platform} />
            <Row label="Server time" value={lastPing.timestamp} mono />
          </dl>
        ) : null}
      </div>
    </main>
  );
}

interface RowProps {
  label: string;
  value: string;
  mono?: boolean;
}

function Row({ label, value, mono }: RowProps): JSX.Element {
  return (
    <div className="flex items-center justify-between">
      <dt className="text-[hsl(var(--fg-muted))]">{label}</dt>
      <dd className={mono ? 'font-mono text-xs' : 'font-medium'}>{value}</dd>
    </div>
  );
}
