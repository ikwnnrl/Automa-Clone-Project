# Design Document

## Overview

Dokumen ini mendefinisikan arsitektur teknis Automation, sebuah aplikasi desktop RPA Windows-first yang dibangun di atas Electron + React + TypeScript. Desain ini langsung memetakan ke 23 Requirement di `requirements.md`, dengan fokus pada tiga pilar:

1. **Multi-process architecture** yang aman dan stabil — Renderer (UI) terisolasi dari Node engine; sub-process khusus untuk UIA helper (C#), Playwright Chromium, dan global keyboard hook agar crash satu komponen tidak menjatuhkan app.
2. **Block-driven engine** dengan registry terpusat, schema Zod, dan eksekutor per kategori — supaya menambah blok baru di masa depan hanya butuh tambah satu file registry, bukan ngutak-atik engine.
3. **Local-first data plane** — SQLite (better-sqlite3) untuk transactional data, file system terstruktur untuk binary asset, semua sensitif dienkripsi AES-256-GCM dengan kunci hasil Argon2id KDF dari master password user.

Pola desain inti yang dipakai:

- **CQRS-light** di IPC — Renderer kirim Command (state-changing) atau Query (read-only) ke Main; Main publish Event ke Renderer untuk update reaktif. Tidak pakai full event sourcing untuk menjaga sederhana.
- **Process supervisor** — Main mengawasi child process (UIA helper, webhook server, Playwright managers); auto-restart dengan backoff jika crash.
- **Reactive state** di Renderer — Zustand store + React Query untuk server-state caching; React Flow sebagai canvas dengan store custom yang sync ke Zustand.

## Architecture

### Process Topology

```
┌─────────────────────────────────────────────────────────────┐
│                    Electron Application                      │
│                                                               │
│  ┌──────────────────────┐     ┌──────────────────────────┐  │
│  │   Renderer Process   │     │      Main Process         │  │
│  │  (BrowserWindow)     │◄────┤   (Node.js + Electron)    │  │
│  │                      │ IPC │                           │  │
│  │  - React 18 UI       │     │  - App lifecycle          │  │
│  │  - React Flow Canvas │     │  - IPC router             │  │
│  │  - Zustand store     │     │  - Service layer          │  │
│  │  - Vite HMR          │     │  - Block engine           │  │
│  └──────────────────────┘     │  - Scheduler (node-cron)  │  │
│                                │  - SQLite (better-sqlite3)│  │
│                                │  - Webhook server         │  │
│                                │  - Tray + globalShortcut  │  │
│                                └────────┬──────────────────┘  │
│                                         │                     │
│                                         │ spawn / JSON-RPC    │
│                          ┌──────────────┼──────────────┐     │
│                          │              │              │     │
│                          ▼              ▼              ▼     │
│              ┌──────────────────┐  ┌────────────┐  ┌─────┐  │
│              │  UIA Helper      │  │ Playwright │  │ uio │  │
│              │  (C# .NET 8)     │  │  Manager   │  │hook │  │
│              │  FlaUI lib       │  │  (Node)    │  │napi │  │
│              │  stdio JSON-RPC  │  │  CDP attach│  │addon│  │
│              └──────────────────┘  └────────────┘  └─────┘  │
│                                                               │
└───────────────────────────────────────────────────────────────┘
                                │
                                │ HTTP / API
        ┌───────────────────────┼─────────────────────┐
        ▼                       ▼                     ▼
┌──────────────┐    ┌────────────────┐    ┌──────────────────┐
│ BitBrowser   │    │  AdsPower      │    │  External APIs   │
│ local API    │    │  local API     │    │  (2Captcha, Tg,  │
│ :54345       │    │  :50325        │    │   Discord, Sheets)│
└──────────────┘    └────────────────┘    └──────────────────┘
```

**Kenapa multi-process:**

| Concern | Solusi | Kenapa |
|---------|--------|--------|
| UI smooth saat workflow heavy | Renderer terpisah dari engine | React tetap 60fps walau engine sibuk image matching |
| Crash isolation | UIA / Playwright sub-process | C# helper crash tidak bawa down Electron |
| Native API access | Sub-process per kebutuhan native | uiohook & .NET pakai native binding terpisah |
| Lifecycle clarity | Main jadi single source of truth | Semua spawn/kill/restart lewat Main |

### Module Layers (Main Process)

```
┌──────────────────────────────────────────────────────────┐
│                    IPC Router (Layer 1)                   │
│         Maps channel → handler dengan Zod validation      │
└────────┬─────────────────────────────────────────────────┘
         │
         ▼
┌──────────────────────────────────────────────────────────┐
│                Service Layer (Layer 2)                    │
│  WorkflowService | RunService | AccountService |          │
│  ScheduleService | SecretService | RecorderService |      │
│  SettingsService | NotificationService                    │
└────────┬─────────────────────────────────────────────────┘
         │
         ▼
┌──────────────────────────────────────────────────────────┐
│              Domain Engine (Layer 3)                      │
│   ┌─────────────────┐  ┌──────────────────┐              │
│   │ ExecutionEngine │  │ BlockRegistry    │              │
│   │  - Run lifecycle│  │  - 200+ block    │              │
│   │  - Variable     │  │    schemas       │              │
│   │    scope        │  │  - Executor map  │              │
│   │  - Output handle│  │                  │              │
│   │    routing      │  │                  │              │
│   └─────────────────┘  └──────────────────┘              │
│   ┌─────────────────┐  ┌──────────────────┐              │
│   │ TemplateResolver│  │ LocatorResolver  │              │
│   │  - {{var}}      │  │  - Multi-strategy│              │
│   │  - filters      │  │  - Fallback      │              │
│   │  - generators   │  │  - Stale tracking│              │
│   └─────────────────┘  └──────────────────┘              │
└────────┬─────────────────────────────────────────────────┘
         │
         ▼
┌──────────────────────────────────────────────────────────┐
│            Adapter Layer (Layer 4)                        │
│  PlaywrightAdapter | UIABridge | DesktopAdapter |         │
│  HttpAdapter | ImapAdapter | CaptchaAdapter |             │
│  BitBrowserAdapter | AdsPowerAdapter | SheetsAdapter      │
└────────┬─────────────────────────────────────────────────┘
         │
         ▼
┌──────────────────────────────────────────────────────────┐
│             Infrastructure (Layer 5)                      │
│  SQLiteRepository | FileSystemStore | CryptoService |     │
│  ProcessSupervisor | Logger                               │
└──────────────────────────────────────────────────────────┘
```

**Aturan dependensi:** layer atas hanya boleh memanggil layer di bawahnya, tidak sebaliknya. IPC tidak boleh akses langsung Adapter atau Infra — selalu via Service.

### Component Diagram (Renderer Process)

```
┌─────────────────────────────────────────────────────────┐
│                   Renderer Process                       │
│                                                          │
│  ┌──────────────────────────────────────────────────┐  │
│  │              Pages (React Router)                 │  │
│  │  /workflows  /editor/:id  /accounts  /schedules  │  │
│  │  /logs       /settings/:tab                       │  │
│  └────────┬─────────────────────────────────────────┘  │
│           │                                              │
│           ▼                                              │
│  ┌──────────────────────────────────────────────────┐  │
│  │           Feature Components                      │  │
│  │  WorkflowEditor (React Flow + property panel)    │  │
│  │  BlockPalette (kategori + search + drag)         │  │
│  │  AccountsTable (TanStack Table virtualized)      │  │
│  │  RunLogsView (timeline + filter)                 │  │
│  │  RecorderControlBar (always-on-top window)       │  │
│  │  ElementPickerOverlay (crosshair + highlight)    │  │
│  └────────┬─────────────────────────────────────────┘  │
│           │                                              │
│           ▼                                              │
│  ┌──────────────────────────────────────────────────┐  │
│  │          State Layer                              │  │
│  │  Zustand stores: workflowStore, runStore,        │  │
│  │  settingsStore, recorderStore, sessionStore      │  │
│  │  React Query: server state cache                 │  │
│  └────────┬─────────────────────────────────────────┘  │
│           │                                              │
│           ▼                                              │
│  ┌──────────────────────────────────────────────────┐  │
│  │       IPC Client (preload bridge)                 │  │
│  │  ipc.workflow.list() | ipc.run.start(id) | ...   │  │
│  │  Type-safe via shared TypeScript types            │  │
│  └──────────────────────────────────────────────────┘  │
│                                                          │
└─────────────────────────────────────────────────────────┘
```

### Sub-Process Detail

#### UIA Helper (C# .NET 8 + FlaUI)

- **Bahasa**: C# (.NET 8) dengan library `FlaUI.UIA3` untuk Windows UI Automation tree access.
- **Komunikasi**: stdio JSON-RPC 2.0 (request/response + push notification).
- **Self-contained build**: dipublish dengan `dotnet publish -c Release -r win-x64 --self-contained` agar tidak butuh .NET runtime di mesin user (~30MB).
- **Lifecycle**: dispawn lazy oleh Main saat blok UIA pertama dipanggil; di-keep-alive selama Electron hidup; di-kill saat app quit.
- **Crash recovery**: ProcessSupervisor restart helper max 3x dengan exponential backoff (1s, 2s, 4s); kalau masih gagal, raise event `UIAHelperUnavailable` ke Renderer.
- **Health check**: ping setiap 30 detik; kalau no-response 10s → assume dead → restart.

Method yang di-expose (RPC):

```
window.find          { strategy: 'title-exact'|'title-contains'|'regex'|'process'|'class'|'active', value }
                     → { handle, title, processName, className, bounds }
window.focus         { handle } → { ok }
window.move          { handle, x, y } → { ok }
window.resize        { handle, width, height } → { ok }
window.minimize|maximize|restore|close { handle } → { ok }
window.getState      { handle } → { state, bounds, isVisible }
window.list          {} → [{ handle, title, processName, ... }]

element.find         { windowHandle, locators[] } → { elementId, foundStrategy }
element.click        { elementId, button?, count? } → { ok }
element.type         { elementId, text, humanLike? } → { ok }
element.sendKeys     { elementId, keys } → { ok }
element.getText      { elementId } → { text }
element.setValue     { elementId, value } → { ok }
element.toggle|expand|collapse { elementId } → { ok }
element.selectItem   { elementId, item } → { ok }
element.dragDrop     { sourceId, targetId } → { ok }
element.wait         { windowHandle, locators[], timeoutMs } → { elementId }
element.getBounds    { elementId } → { x, y, width, height }

picker.start         {} → push events: { type: 'hover', element }, { type: 'pick', element, locators }
picker.cancel        {} → { ok }

event.subscribe      { type: 'window-opened'|'window-closed'|'focus-changed' }
event.unsubscribe    { subscriptionId }

system.ping          {} → { ok, version, uptime }
```

Notification (push dari helper ke Main):
```
window.opened   { handle, title, processName }
window.closed   { handle }
focus.changed   { handle }
picker.event    { type, ...payload }
```

#### Playwright Manager (Node sub-process)

Awalnya saya pertimbangkan jalankan Playwright langsung di Main process. Tapi:

- **Memory pressure** — Playwright + browser context bisa makan 200-400MB; kalau crash, bawa Electron Main.
- **Concurrency** — workflow paralel dengan beberapa browser butuh isolasi.

Jadi: **PlaywrightManager** = Node sub-process per workflow run (atau pool dengan limit). Diatur via:

- IPC dari Main ke manager via stdio JSON-RPC mirip UIA.
- Manager handle: `chromium.launch()`, `connectOverCDP()` (untuk BitBrowser/AdsPower), page object lifecycle.
- Output streaming (logs, screenshots) ke Main lewat IPC.
- Auto-cleanup browser saat run selesai/abort.

Method utama (RPC):
```
context.create        { mode: 'launch'|'attach', cdpUrl?, options } → { contextId }
context.close         { contextId } → { ok }
page.create           { contextId, url? } → { pageId }
page.goto             { pageId, url, timeout? } → { ok }
page.click            { pageId, locators[], options } → { ok }
page.type             { pageId, locators[], text, humanLike? } → { ok }
page.evaluate         { pageId, script, args? } → { result }
page.screenshot       { pageId, fullPage?, elementLocators? } → { base64 | path }
page.waitForElement   { pageId, locators[], state, timeout } → { ok }
page.frame.switch     { pageId, locators[]|index|id } → { frameId }
page.frame.main       { pageId } → { ok }
network.blockResources{ pageId, patterns, types } → { ok }
network.setProxy      { pageId, proxyConfig } → { ok }
download.wait         { pageId, folder, timeout } → { filePath }
dialog.setHandler     { pageId, action, promptText? } → { ok }
dialog.waitFor        { pageId, timeout } → { type, message, defaultValue }
```

Page state diabstraksi via opaque ID; Renderer/engine tidak pegang Playwright object langsung.

#### uiohook-napi (in-process Native Addon)

Tidak butuh sub-process karena uiohook-napi adalah native addon yang load ke Node Main. Tapi:

- Tracking start/stop dilakukan di Main thread.
- Event listener di-debounce supaya tidak overload IPC.
- Recorder gunakan ini untuk Macro Mode (mouse + keyboard global capture) dan untuk Global Hotkey trigger registration sebagai alternatif Electron `globalShortcut` (yang tidak handle modifier komplek).

#### Webhook Server (in-process)

- Pakai `fastify` (lightweight, type-safe) di Main process, listen di `127.0.0.1:7878` (configurable).
- Bind ke `0.0.0.0` opsional dengan warning eksplisit.
- Endpoint: `POST /webhook/:workflowId` dengan optional auth header `X-Automation-Token`.
- Body diteruskan ke ExecutionEngine sebagai variabel `$trigger.payload`.
- Daftar endpoint aktif di-track per workflow yang punya trigger Webhook.

Tidak perlu sub-process karena overhead-nya kecil dan harus reagibel cepat.


## Components and Interfaces

### Block Schema (Universal)

Setiap blok punya schema TypeScript yang dideklarasikan via Zod. Schema dipakai untuk:
1. Validasi parameter di Renderer (form generator otomatis).
2. Validasi saat workflow di-load / diimpor.
3. Type-safety di executor.

```typescript
// shared/types/block.ts
import { z } from 'zod';

export type BlockContext = 'web' | 'win' | 'desktop' | 'control' | 'data' | 'trigger' | 'notification' | 'integration' | 'interactive';

export type OutputHandleType =
  | 'success' | 'error'           // universal
  | 'true' | 'false'              // If/Else
  | 'iterate' | 'done'            // Loop
  | 'try' | 'catch'               // Try/Catch
  | 'found' | 'not-found'         // Find Image
  | 'joined' | 'timeout'          // Wait Connections
  | 'next'                        // Trigger
  | 'case'                        // Switch (with caseValue label)
  | 'branch'                      // Parallel (with branchIndex label)
  | 'button';                     // Display Message Box (with buttonLabel)

export interface BlockOutputHandle {
  id: string;                     // unique within block (e.g. "success", "case-active", "button-OK")
  type: OutputHandleType;
  label?: string;                 // user-visible label
  color?: string;                 // hex; defaults from type
}

export interface BlockSchema<TParams = unknown> {
  type: string;                   // unique identifier e.g. "web.click-element"
  context: BlockContext;
  category: string;               // for palette grouping
  displayName: string;            // i18n key
  icon: string;                   // lucide icon name or custom svg ref
  description: string;            // i18n key
  paramsSchema: z.ZodType<TParams>;
  defaultParams: TParams;
  outputHandles: BlockOutputHandle[];
  outputContext?: {               // what variables are populated to next block
    [handleId: string]: { name: string; type: string; description: string }[];
  };
  capabilities?: {
    supportsHumanLike?: boolean;
    requiresWebPage?: boolean;
    requiresWindow?: boolean;
    isInteractive?: boolean;      // dialog blocks
    isDestructive?: boolean;      // for dry-run skip
  };
  onError?: {
    defaultAction: 'stop' | 'skip' | 'retry' | 'goto';
    defaultRetryAttempts?: number;
  };
}
```

Contoh konkret untuk `web.click-element`:

```typescript
const ClickElementSchema: BlockSchema<{
  target: ElementRef;
  webPage: WebPageRef;
  button?: 'left' | 'right' | 'middle';
  clickCount?: number;
  humanLike?: boolean;
  waitAfter?: number;
}> = {
  type: 'web.click-element',
  context: 'web',
  category: 'web.interaction',
  displayName: 'block.web.clickElement.name',
  icon: 'mouse-pointer-click',
  description: 'block.web.clickElement.desc',
  paramsSchema: z.object({
    target: ElementRefSchema,
    webPage: WebPageRefSchema,
    button: z.enum(['left', 'right', 'middle']).default('left'),
    clickCount: z.number().int().min(1).max(3).default(1),
    humanLike: z.boolean().default(false),
    waitAfter: z.number().min(0).default(0),
  }),
  defaultParams: { /* ... */ },
  outputHandles: [
    { id: 'success', type: 'success' },
    { id: 'error', type: 'error' },
  ],
  outputContext: {
    success: [{ name: 'previousData', type: 'object', description: 'click result with element bounds' }],
    error: [{ name: 'previousError', type: 'object', description: 'error details' }],
  },
  capabilities: { supportsHumanLike: true, requiresWebPage: true },
  onError: { defaultAction: 'stop' },
};
```

### Block Registry

```typescript
// engine/block-registry.ts
class BlockRegistry {
  private schemas = new Map<string, BlockSchema>();
  private executors = new Map<string, BlockExecutor>();

  register<T>(schema: BlockSchema<T>, executor: BlockExecutor<T>): void;
  getSchema(type: string): BlockSchema | undefined;
  getExecutor(type: string): BlockExecutor | undefined;
  getByCategory(category: string): BlockSchema[];
  getByContext(context: BlockContext): BlockSchema[];
  search(query: string): BlockSchema[];   // fuzzy match nama/alias/category
}

interface BlockExecutor<TParams = unknown> {
  execute(ctx: ExecutionContext, params: TParams): Promise<ExecutionResult>;
}

interface ExecutionContext {
  runId: string;
  workflowId: string;
  blockId: string;
  variables: VariableScope;
  templateResolver: TemplateResolver;
  locatorResolver: LocatorResolver;
  adapters: {
    playwright: PlaywrightAdapter;
    uia: UIABridge;
    desktop: DesktopAdapter;
    http: HttpAdapter;
    // ... dst
  };
  logger: BlockLogger;
  abortSignal: AbortSignal;
}

interface ExecutionResult {
  outputHandle: string;             // which handle to route from (default: 'success')
  output?: unknown;                 // becomes previousData
  variables?: Record<string, unknown>; // additional vars to set
  screenshotPath?: string;
}
```

Block dijalankan oleh `ExecutionEngine` yang:
1. Resolve template di params (`{{var}}` → actual values).
2. Validasi params dengan Zod schema.
3. Cek `Run When` precondition; kalau false → status `skipped`, route ke `success`.
4. Panggil executor dengan ExecutionContext.
5. Apply onError handler kalau executor throw.
6. Tulis log entry + (opsional) auto-screenshot.
7. Routing ke node selanjutnya berdasarkan `outputHandle`.

### Block Catalog Inventory (Dirangkum dari Req 2-13)

Saya buat tabel ringkas berapa banyak blok per kategori untuk perencanaan implementasi:

| Kategori | Konteks | Jumlah | Sumber |
|----------|---------|--------|--------|
| Web — Navigation | web | 9 | Req 2.1 |
| Web — Element Interaction | web | 12 | Req 2.2 |
| Web — Wait | web | 6 | Req 2.3 |
| Web — Scraping | web | 9 | Req 2.4 |
| Web — Screenshot/Asset | web | 3 | Req 2.5 |
| Web — Scripting | web | 3 | Req 2.6 |
| Web — Storage | web | 4 | Req 2.7 |
| Web — Form/Frame/Network/Proxy/Debug/Dialog/ActiveElement/InsertData | web | 11 | Req 2.8-2.16 |
| Win — Window mgmt | win | 11 | Req 3.1 |
| Win — UIA Interaction | win | 14 | Req 3.3 |
| Desktop — Mouse/Keyboard/Image/OCR/Pixel/Capture/Process/Display | desktop | 28 | Req 4 |
| Control Flow | control | 13+ | Req 7 |
| Data — Variable/Math/HTTP/File/Parse/Excel/PDF/IMAP/TOTP/Captcha/Clipboard/Random/Date/String/Table/Secret/Storage/State/Sheets/Log | data | 60+ | Req 8 |
| Account/Profile | data | 3 | Req 9 |
| Anti-Detect Browser | integration | 11 | Req 10 |
| Anti-Detection Helper | desktop/web | 3 | Req 11 |
| Triggers | trigger | 8 | Req 12 |
| Notifications | notification | 5 | Req 13 |
| Sub-Workflow | control | 1 | Req 20 |
| Interactive Dialogs | interactive | 5 | Req 22 |

**Total: ~220 unique blocks**. Strategi implementasi: registry-driven, satu file deklaratif per blok di `engine/blocks/<context>/<name>.ts`.

### Variable Scope & Template Resolver

Variable scope chain (resolusi top-down):

```
1. Local block context     ($loopItem, $loopIndex, $account, $trigger, $activeElement, etc)
2. Function-local          (di dalam Try/Catch, Repeat Task, Sub-Workflow)
3. Loop-local              (variabel set dalam loop body)
4. Workflow                (Set Variable saat run)
5. Global                  (variabel.<name> persistent? — tidak, sama dgn workflow di MVP)
6. Workflow Storage        ({{storage.<key>}} - read-only cache, KV persistent dari DB)
7. Workflow metadata       ({{workflow.id}}, dst — read-only)
8. Inline generators       ({{random.uuid}}, {{date.now}})
```

Resolver:

```typescript
class TemplateResolver {
  resolve(template: string, scope: VariableScope): string;
  resolveValue(template: string, scope: VariableScope): unknown;
  // Tokenize: {{ expression }}
  // Parse expression: path[.field][[index]] | filter1 | filter2:arg1,arg2
  // Built-in filters: uppercase, lowercase, trim, length, substring, replace, default,
  //   format, round, stringify, parse, encode, decode
  // Generators: random.number, random.uuid, random.string, date.now, date.today
}
```

Strict mode (workflow-level setting): kalau referensi tidak ditemukan → throw `TemplateRefNotFound` instead of empty string.

### Locator Resolver (Multi-Strategy)

```typescript
interface ElementRef {
  // Either inline locator or library reference
  libraryId?: string;             // ref to Element Library entry
  inline?: ElementLocators;
}

interface ElementLocators {
  context: 'web' | 'win';
  strategies: LocatorStrategy[];  // ordered by priority
  imageHash?: string;             // last-resort fallback
}

type LocatorStrategy =
  | { type: 'data-testid'; value: string }
  | { type: 'id'; value: string }
  | { type: 'css'; value: string; pierceShadow?: boolean }
  | { type: 'xpath'; value: string }
  | { type: 'text'; value: string; exact?: boolean }
  | { type: 'automation-id'; value: string }
  | { type: 'name-controltype'; name: string; controlType: string }
  | { type: 'xpath-uia'; value: string };

class LocatorResolver {
  async resolveWeb(pageId: string, locators: ElementLocators): Promise<{ found: boolean; usedStrategy: number; elementHandle?: string }>;
  async resolveWin(windowHandle: string, locators: ElementLocators): Promise<{ found: boolean; usedStrategy: number; elementId?: string }>;
  // Tries each strategy in order; on success returns the index used
  // Updates Element Library "last_verified_at" + "stale_count"
}
```

### Execution Engine — Flow Algorithm

Engine dijalankan sebagai async state machine per run. Pseudo-code:

```
function executeRun(workflow, triggerPayload):
  runState = createRunState(workflow, triggerPayload)
  startNode = findTriggerNode(workflow)
  queue = [startNode]
  while queue.notEmpty() and not runState.aborted:
    node = queue.shift()
    if node.alreadyExecuted and node.type != 'loop-iterate-target':
      continue                              // prevent re-execution unless loop
    runState.currentBlock = node.id
    persistCheckpoint(runState)             // for crash recovery

    // Pre-execute checks
    if node.runWhen and not evaluateRunWhen(node, runState):
      log(node, status='skipped')
      enqueueNext(node, 'success')
      continue

    if node.breakpoint and runState.debugMode:
      pauseAndAwaitStepCommand(runState)

    // Execute
    try:
      params = resolveTemplate(node.params, runState.scope)
      validateZod(node.type, params)
      result = await blockRegistry.execute(node.type, ctx, params)
      log(node, status='success', input=params, output=result.output, handle=result.outputHandle)
      runState.scope.previousData = result.output
      mergeVariables(runState.scope, result.variables)
      enqueueNext(node, result.outputHandle)
    catch error:
      if shouldRetry(node.onError, attempt):
        await sleep(backoffDelay)
        attempt++; retry
      if node.errorHandle.connected:
        log(node, status='error')
        runState.scope.previousError = error
        enqueueNext(node, 'error')
      else:
        applyOnErrorSetting(node.onError)  // stop / skip / goto

  finalizeRun(runState)

function enqueueNext(node, outputHandle):
  edges = workflow.edges.filter(e => e.source === node.id and e.sourceHandle === outputHandle)
  for edge in edges:                       // fan-out: multiple targets all run
    queue.push(workflow.findNode(edge.target))
```

**Parallel branch** spawn multiple sub-queues yang dijalankan dengan `Promise.all` di parent task.
**Loop** dimasukkan sebagai re-enqueue node di handle `iterate`; `done` dipicu setelah semua iterasi.
**Sub-Workflow** spawn nested executeRun dengan scope terisolasi; output dipetakan ke parent via output schema.

### Recorder State Machine

```
                     ┌──────────┐
       app start ───►│   Idle   │
                     └─────┬────┘
                           │ user clicks Record / hotkey
                           ▼
                     ┌──────────────────┐
                     │  ModeDetection   │ poll active window every 200ms
                     │  - getActiveWin  │
                     │  - is Chromium?  │
                     │  - has UIA tree? │
                     └─────┬─────────┬──┘
                           │         │
            chromium       │         │  has UIA tree
                           ▼         ▼
                     ┌──────────┐  ┌──────────┐
                     │ Web Mode │  │ Win Mode │
                     │ CDP injec│  │ UIA event│
                     └─────┬────┘  └─────┬────┘
                           │              │   no UIA
                           │              ▼
                           │      ┌──────────────┐
                           │      │  Macro Mode  │
                           │      │  uiohook     │
                           │      └─────┬────────┘
                           │            │
                           ▼            ▼
                       ┌─────────────────┐
                       │  Capturing      │  emit step events to UI
                       │  events         │
                       └────┬───┬────────┘
                            │   │ user pause / change focus
                            │   │
                            │   ▼
                            │ ┌──────────┐
                            │ │  Paused  │
                            │ └────┬─────┘
                            │      │ resume
                            │      │
                            │ user stop / hotkey
                            ▼
                       ┌────────────────┐
                       │ ReviewModal    │  user edit/reorder/delete
                       │ - postProcess  │  - merge type events
                       │ - generateNodes│  - resolve locators
                       └────┬───────────┘
                            │ commit
                            ▼
                       ┌────────────────┐
                       │ AppendToCanvas │
                       │ + raw recording│
                       │ persisted      │
                       └────────────────┘
```

Auto-switching logic: `ActiveWindowMonitor` di Main publish event setiap 200ms saat recording aktif; Recorder service decide mode dan switch capture engine. Saat switch, current capture buffer di-flush jadi step boundary baru.

### IPC Contract

Semua channel pakai naming convention `<domain>.<action>` dan dipanggil via type-safe preload bridge.

```typescript
// shared/ipc-contract.ts
export interface IpcContract {
  // Workflow
  'workflow.list': { req: { folderId?: string; tag?: string; search?: string }; res: WorkflowSummary[] };
  'workflow.get': { req: { id: string }; res: WorkflowDetail };
  'workflow.create': { req: { name: string; folderId?: string }; res: { id: string } };
  'workflow.save': { req: { id: string; nodes: Node[]; edges: Edge[]; meta: WorkflowMeta }; res: { versionId: string } };
  'workflow.delete': { req: { id: string }; res: { ok: true } };
  'workflow.restore': { req: { id: string }; res: { ok: true } };
  'workflow.duplicate': { req: { id: string }; res: { id: string } };
  'workflow.export': { req: { id: string }; res: { json: string } };
  'workflow.import': { req: { json: string; conflict: 'rename'|'overwrite'|'skip' }; res: { id: string } };
  'workflow.versions.list': { req: { id: string }; res: WorkflowVersion[] };
  'workflow.versions.restore': { req: { id: string; versionId: string }; res: { ok: true } };

  // Run
  'run.start': { req: { workflowId: string; mode?: 'normal'|'test'|'debug'; inputs?: object }; res: { runId: string } };
  'run.stop': { req: { runId: string }; res: { ok: true } };
  'run.pause': { req: { runId: string }; res: { ok: true } };
  'run.resume': { req: { runId: string }; res: { ok: true } };
  'run.step': { req: { runId: string; mode: 'over'|'into' }; res: { ok: true } };
  'run.list': { req: { workflowId?: string; status?: RunStatus; from?: string; to?: string }; res: RunSummary[] };
  'run.get': { req: { runId: string }; res: RunDetail };
  'run.replay': { req: { runId: string }; res: { runId: string } };

  // Recorder
  'recorder.start': { req: { workflowId: string; mode?: 'auto'|'web'|'win'|'macro' }; res: { ok: true } };
  'recorder.stop': { req: {}; res: RecordedSession };
  'recorder.pause': { req: {}; res: { ok: true } };
  'recorder.commit': { req: { sessionId: string; steps: RecordedStep[]; targetNodeId?: string }; res: { addedNodeIds: string[] } };

  // Element picker
  'picker.start': { req: { context: 'web'|'win'; webPageId?: string; windowHandle?: string }; res: { libraryId: string; locators: ElementLocators } };
  'picker.cancel': { req: {}; res: { ok: true } };

  // Account
  'account.list': { req: { filter?: AccountFilter }; res: AccountRow[] };
  'account.bulkInsert': { req: { rows: object[]; columnMap: Record<string,string> }; res: { inserted: number } };
  'account.update': { req: { id: string; fields: object }; res: { ok: true } };
  'account.delete': { req: { ids: string[] }; res: { ok: true } };
  'account.export': { req: { ids?: string[]; includeSecrets: boolean }; res: { csvPath: string } };

  // Schedule
  'schedule.list': { req: {}; res: Schedule[] };
  'schedule.upsert': { req: Schedule; res: { id: string } };
  'schedule.toggle': { req: { id: string; enabled: boolean }; res: { ok: true } };

  // Settings
  'settings.get': { req: { tab: SettingsTab }; res: SettingsSection };
  'settings.update': { req: { tab: SettingsTab; values: object }; res: { ok: true } };

  // Secrets
  'secret.unlock': { req: { masterPassword: string }; res: { ok: true } };
  'secret.lock': { req: {}; res: { ok: true } };
  'secret.changePassword': { req: { oldPassword: string; newPassword: string }; res: { ok: true } };
  'secret.set': { req: { key: string; value: string }; res: { ok: true } };
  'secret.get': { req: { key: string }; res: { value: string } };

  // Diagnostics
  'diagnostics.get': { req: {}; res: DiagnosticsInfo };
  'diagnostics.testIntegration': { req: { provider: string }; res: { ok: boolean; message?: string } };
}

// Events (Main → Renderer push)
export interface IpcEvents {
  'run.progress': { runId: string; blockId: string; status: BlockStatus; output?: unknown };
  'run.completed': { runId: string; status: 'success'|'failed'|'cancelled'; durationMs: number };
  'run.log': { runId: string; entry: LogEntry };
  'recorder.step': { mode: RecorderMode; step: RecordedStep };
  'recorder.modeChanged': { mode: RecorderMode };
  'tray.actionRequested': { action: 'open'|'runLast'|'stopAll'|'quickRun'; workflowId?: string };
  'updater.available': { version: string; releaseNotes: string };
  'updater.downloaded': { version: string };
  'system.lockChanged': { locked: boolean };
  'webhook.requestReceived': { workflowId: string; runId: string };
}
```

Type safety via `electron-trpc` atau hand-rolled bridge dengan generics:
```typescript
window.ipc.workflow.save({ id, nodes, edges, meta }) // typed!
```


## Data Models

### SQLite Schema

Database file: `<userData>/automation/automation.db` (better-sqlite3, WAL mode aktif).

Migration manajemen pakai `umzug` atau hand-rolled dengan `PRAGMA user_version`.

```sql
-- ============================================================
-- Core: workflows & versions
-- ============================================================
CREATE TABLE workflows (
  id              TEXT PRIMARY KEY,                -- nanoid 12 char
  name            TEXT NOT NULL,
  description     TEXT DEFAULT '',
  folder_id       TEXT REFERENCES folders(id) ON DELETE SET NULL,
  tags            TEXT DEFAULT '[]',               -- JSON array of strings
  is_template     INTEGER DEFAULT 0,
  is_library      INTEGER DEFAULT 0,               -- sub-workflow flag
  is_starred      INTEGER DEFAULT 0,               -- pinned to tray quick-run
  trash_status    TEXT DEFAULT 'active',           -- 'active' | 'trashed'
  trashed_at      TEXT,                            -- ISO date
  graph_json      TEXT NOT NULL,                   -- nodes + edges + variables + element_library + meta
  io_schema_json  TEXT,                            -- inputs/outputs for library workflows
  settings_json   TEXT DEFAULT '{}',               -- workflow-specific settings (humanLike, autoScreenshot, strictMode, etc)
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL,
  last_run_at     TEXT,
  last_run_status TEXT
);
CREATE INDEX idx_workflows_folder ON workflows(folder_id);
CREATE INDEX idx_workflows_status ON workflows(trash_status);
CREATE INDEX idx_workflows_starred ON workflows(is_starred);

CREATE TABLE workflow_versions (
  id              TEXT PRIMARY KEY,
  workflow_id     TEXT NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
  saved_at        TEXT NOT NULL,
  saved_by        TEXT NOT NULL,                   -- 'user' | 'autosave'
  change_note     TEXT,
  graph_json      TEXT NOT NULL,
  diff_summary    TEXT                             -- JSON: { added, removed, modified }
);
CREATE INDEX idx_versions_workflow ON workflow_versions(workflow_id, saved_at DESC);

CREATE TABLE folders (
  id              TEXT PRIMARY KEY,
  parent_id       TEXT REFERENCES folders(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  color           TEXT,
  position        INTEGER DEFAULT 0,
  created_at      TEXT NOT NULL
);
CREATE INDEX idx_folders_parent ON folders(parent_id);

-- ============================================================
-- Runs & logs
-- ============================================================
CREATE TABLE runs (
  id              TEXT PRIMARY KEY,
  workflow_id     TEXT NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
  parent_run_id   TEXT REFERENCES runs(id),         -- for sub-workflow runs
  trigger_type    TEXT NOT NULL,                    -- 'manual' | 'schedule' | 'hotkey' | 'webhook' | 'startup' | 'browser-event' | 'visit-url' | 'element-change' | 'sub-workflow'
  trigger_payload TEXT,                             -- JSON
  status          TEXT NOT NULL,                    -- 'running' | 'success' | 'failed' | 'cancelled' | 'paused'
  started_at      TEXT NOT NULL,
  ended_at        TEXT,
  duration_ms     INTEGER,
  error_message   TEXT,
  checkpoint_json TEXT,                             -- last saved engine state for resume
  output_json     TEXT,                             -- final outputs (for library workflow)
  inputs_json     TEXT
);
CREATE INDEX idx_runs_workflow ON runs(workflow_id, started_at DESC);
CREATE INDEX idx_runs_status ON runs(status);

CREATE TABLE run_logs (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id          TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
  block_id        TEXT NOT NULL,                    -- node id within workflow graph
  block_type      TEXT NOT NULL,
  sequence        INTEGER NOT NULL,                 -- order within run
  timestamp       TEXT NOT NULL,
  status          TEXT NOT NULL,                    -- 'success' | 'error' | 'skipped'
  output_handle   TEXT,                             -- which output handle activated
  duration_ms     INTEGER,
  input_json      TEXT,                             -- masked secrets
  output_json     TEXT,
  error_message   TEXT,
  screenshot_path TEXT
);
CREATE INDEX idx_run_logs_run ON run_logs(run_id, sequence);

-- ============================================================
-- Schedules & triggers
-- ============================================================
CREATE TABLE schedules (
  id              TEXT PRIMARY KEY,
  workflow_id     TEXT NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
  cron_expression TEXT NOT NULL,
  timezone        TEXT DEFAULT 'local',
  enabled         INTEGER DEFAULT 1,
  next_run_at     TEXT,
  last_run_at     TEXT,
  last_run_status TEXT,
  created_at      TEXT NOT NULL
);
CREATE INDEX idx_schedules_enabled ON schedules(enabled, next_run_at);

CREATE TABLE hotkeys (
  id              TEXT PRIMARY KEY,
  workflow_id     TEXT REFERENCES workflows(id) ON DELETE CASCADE,
  scope           TEXT NOT NULL,                    -- 'workflow' | 'app' (recorder, runLast, stopAll)
  action          TEXT,                             -- when scope='app'
  accelerator     TEXT NOT NULL UNIQUE,             -- e.g. "Ctrl+Alt+R"
  enabled         INTEGER DEFAULT 1,
  created_at      TEXT NOT NULL
);

CREATE TABLE webhook_endpoints (
  id              TEXT PRIMARY KEY,
  workflow_id     TEXT NOT NULL UNIQUE REFERENCES workflows(id) ON DELETE CASCADE,
  shared_secret   TEXT,                             -- optional override; default from settings
  enabled         INTEGER DEFAULT 1
);

-- ============================================================
-- Accounts (farming layer)
-- ============================================================
CREATE TABLE account_columns (
  id              TEXT PRIMARY KEY,
  name            TEXT NOT NULL UNIQUE,             -- column key
  display_name    TEXT NOT NULL,
  type            TEXT NOT NULL,                    -- 'text'|'number'|'secret'|'date'|'boolean'
  is_default      INTEGER DEFAULT 0,                -- system columns can't be deleted
  position        INTEGER DEFAULT 0,
  created_at      TEXT NOT NULL
);
-- Default rows seeded on first install: id,name,email,wallet_address,private_key,seed_phrase,password,proxy,bitbrowser_profile_id,adspower_profile_id,notes,status,last_run_at

CREATE TABLE accounts (
  id              TEXT PRIMARY KEY,
  data_json       TEXT NOT NULL,                    -- { columnName: value }, secrets stored as encrypted blobs
  status          TEXT DEFAULT 'pending',
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL
);
CREATE INDEX idx_accounts_status ON accounts(status);

-- ============================================================
-- Element library (shared selector store per workflow)
-- ============================================================
CREATE TABLE element_library (
  id              TEXT PRIMARY KEY,
  workflow_id     TEXT NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  context         TEXT NOT NULL,                    -- 'web' | 'win'
  locators_json   TEXT NOT NULL,                    -- ordered strategies
  screenshot_path TEXT,
  is_stale        INTEGER DEFAULT 0,
  stale_count     INTEGER DEFAULT 0,
  last_verified_at TEXT,
  created_at      TEXT NOT NULL
);
CREATE INDEX idx_element_library_workflow ON element_library(workflow_id);

-- ============================================================
-- Workflow Storage (persistent KV)
-- ============================================================
CREATE TABLE workflow_storage (
  workflow_id     TEXT NOT NULL,                    -- 'global' for cross-workflow shared
  key             TEXT NOT NULL,
  value_json      TEXT NOT NULL,
  expires_at      TEXT,                             -- TTL
  updated_at      TEXT NOT NULL,
  PRIMARY KEY (workflow_id, key)
);
CREATE INDEX idx_workflow_storage_expires ON workflow_storage(expires_at) WHERE expires_at IS NOT NULL;

-- ============================================================
-- Secrets (encrypted KV)
-- ============================================================
CREATE TABLE secrets (
  key             TEXT PRIMARY KEY,
  ciphertext      BLOB NOT NULL,                    -- AES-256-GCM
  nonce           BLOB NOT NULL,                    -- 12 bytes
  auth_tag        BLOB NOT NULL,                    -- 16 bytes
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL
);

CREATE TABLE security (
  id              INTEGER PRIMARY KEY CHECK (id = 1),
  master_verifier BLOB NOT NULL,                    -- argon2id hash of master password
  kdf_params      TEXT NOT NULL,                    -- JSON: { salt, memCost, timeCost, parallelism }
  created_at      TEXT NOT NULL
);

-- ============================================================
-- Recordings & assets registry
-- ============================================================
CREATE TABLE recordings (
  id              TEXT PRIMARY KEY,
  workflow_id     TEXT REFERENCES workflows(id) ON DELETE SET NULL,
  mode            TEXT NOT NULL,                    -- 'web' | 'win' | 'macro' | 'mixed'
  raw_events_path TEXT NOT NULL,                    -- file path to raw .json
  generated_node_ids_json TEXT,                     -- which nodes generated from this
  duration_ms     INTEGER,
  step_count      INTEGER,
  created_at      TEXT NOT NULL
);

CREATE TABLE settings (
  key             TEXT PRIMARY KEY,
  value_json      TEXT NOT NULL,
  updated_at      TEXT NOT NULL
);
-- Keys: 'general', 'browser', 'hotkeys', 'notifications', 'antiDetect', 'apiKeys', 'webhookServer', 'security', 'storage', 'about', 'onboardingCompleted'

CREATE TABLE backup_history (
  id              TEXT PRIMARY KEY,
  file_path       TEXT NOT NULL,
  size_bytes      INTEGER,
  type            TEXT NOT NULL,                    -- 'manual' | 'auto-daily'
  created_at      TEXT NOT NULL
);
```

### File System Layout

```
<userData>/automation/
├── automation.db                           # SQLite main
├── automation.db-shm                       # WAL shared memory
├── automation.db-wal                       # WAL log
├── screenshots/
│   └── <runId>/
│       └── <blockId>-<timestamp>.png       # auto-screenshot on error
├── recordings/
│   └── <recordingId>.json                  # raw captured events
├── images/                                 # template images for "Click on Image"
│   └── <imageId>.png
├── ocr-temp/                               # transient OCR processing
├── exports/                                # workflow .automa.json + CSV
├── backups/                                # ZIP backup files
├── logs/
│   ├── error-YYYY-MM-DD.log                # rotated
│   └── debug-YYYY-MM-DD.log
└── tessdata/                               # Tesseract trained data (eng, ind)
    ├── eng.traineddata
    └── ind.traineddata
```

### Workflow Graph JSON Schema

Disimpan di `workflows.graph_json`:

```typescript
interface WorkflowGraph {
  schemaVersion: 1;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  variables: WorkflowVariable[];           // declared variables (for autocomplete)
  elementLibraryRefs: string[];            // element_library ids used
  groups: NodeGroup[];                     // visual containers
  meta: {
    canvasViewport: { x: number; y: number; zoom: number };
    minimapVisible: boolean;
  };
}

interface WorkflowNode {
  id: string;
  type: string;                            // BlockSchema.type
  position: { x: number; y: number };
  params: Record<string, unknown>;
  label?: string;                          // user-given name (overrides displayName)
  groupId?: string;                        // ref to groups[]
  // Per-block overrides
  runWhen?: string;                        // template expression
  onError?: { action: 'stop'|'skip'|'retry'|'goto'; retryAttempts?: number; gotoBlockId?: string };
  autoScreenshot?: boolean;                // override workflow setting
  breakpoint?: boolean;
  notes?: string;
  gotoLabel?: string;                      // for Goto Block target
}

interface WorkflowEdge {
  id: string;
  source: string;                          // nodeId
  sourceHandle: string;                    // 'success' | 'error' | 'true' | ...
  target: string;
  targetHandle: 'in';
  label?: string;
}

interface NodeGroup {
  id: string;
  title: string;
  color?: string;
  collapsed: boolean;
  nodeIds: string[];
  position: { x: number; y: number };
  size: { width: number; height: number };
}
```

### Workflow Export Format (`.automa.json`)

```typescript
interface WorkflowExport {
  formatVersion: 1;
  exportedAt: string;
  app: { name: 'Automation'; version: string };
  workflow: {
    name: string;
    description: string;
    tags: string[];
    isLibrary: boolean;
    ioSchema?: { inputs: IOField[]; outputs: IOField[] };
    settings: WorkflowSettings;
    graph: WorkflowGraph;
    elementLibrary: ElementLibraryEntry[];     // resolved entries (locators only, no screenshot binary)
    storageDefaults?: Record<string, unknown>; // optional initial KV
  };
  dependencies?: {
    subWorkflows: { name: string; importKey: string }[]; // by name, resolved on import
  };
  // NO secrets, NO accounts, NO run history
  // Secret references replaced: <SECRET:secret_name>
}
```


## Error Handling

### Error Taxonomy

Engine pakai hierarki error class yang konsisten supaya UI bisa render pesan ramah-baca dan tindakan recovery yang tepat.

```typescript
// engine/errors.ts
class AutomationError extends Error {
  code: string;              // unique error code
  blockId?: string;
  recoverable: boolean;
  context?: object;
}

// Categorical subclasses
class ValidationError extends AutomationError      // schema/zod failure
class TemplateError extends AutomationError        // {{var}} not found in strict mode
class LocatorError extends AutomationError         // ElementNotFound, AllStrategiesFailed
class WebContextError extends AutomationError      // WebContextMissing, NavigationFailed
class WinContextError extends AutomationError      // WindowNotFound, UIABridgeUnavailable
class DesktopError extends AutomationError         // ImageNotFound, OCRFailed, MultiMonitorMismatch
class IntegrationError extends AutomationError     // BitBrowserApiDown, CaptchaProviderError
class SecurityError extends AutomationError        // VaultLocked, MasterPasswordIncorrect
class ResourceError extends AutomationError        // OutOfMemory, ProcessSpawnFailed
class FlowError extends AutomationError            // GotoCycle, MaxRecursionExceeded
class HeadlessIncompatibleError extends AutomationError // Interactive block in headless run
```

### Error Handling Strategy per Layer

| Layer | Strategi |
|-------|----------|
| Block Executor | Throw subclass of AutomationError dengan code spesifik. Tidak pernah swallow. |
| ExecutionEngine | Catch AutomationError → apply onError config (stop/skip/retry/goto) → log + emit event. Catch unknown error → wrap jadi AutomationError(`UnknownExecutorError`) + log full stack. |
| IPC Router | Validasi input dengan Zod sebelum hit Service. Service error di-serialize ke IpcErrorResponse. |
| Sub-process supervisor | Auto-restart UIA helper / Playwright manager max 3x dengan exponential backoff. Setelah 3x: emit `processUnavailable` event, blok yang butuh process throw `ResourceError`. |
| Renderer | Toast notification untuk error non-critical. Modal untuk critical (vault lock, master password mismatch, file corrupt). |

### Crash Recovery

- ExecutionEngine tulis `runs.checkpoint_json` setiap blok selesai (state minimal: current node id, scope variables, loop counters).
- Saat app start, scan `runs WHERE status = 'running'` → tampilkan dialog "Resume {N} interrupted runs?" dengan pilihan Resume / Mark as Failed / Skip.
- Resume restore scope dari checkpoint, mulai dari node aktif (atau next node sesudah checkpoint terakhir kalau aman dianggap selesai).
- Untuk blok web yang melibatkan tab terbuka, resume akan **tidak menyambung ke browser lama** (karena Playwright manager sub-process mati). Engine akan mark blok web yang punya checkpoint dengan flag "browser-state-lost"; user harus manual restart workflow.

### Auto-Update Failure Mode

- electron-updater download di background; download gagal → silent retry next check, log warning.
- Install gagal (file corrupt) → notif user dengan tombol "Download Again" atau "Skip This Version".

## Testing Strategy

### Pyramid

```
                ╲      E2E (Playwright Test)
                 ╲     - Full workflow run scenarios
                  ╲    - UI smoke tests
                   ╲   ~10 tests, slow
                    ╲
              ╲╲╲╲╲╲╲╲╲    Integration
              ╲     ╲  ╲   - IPC contract per channel
              ╲     ╲  ╲   - Engine + adapter (mocked browser)
              ╲     ╲  ╲   - SQLite migrations + repos
              ╲     ╲  ╲   ~80 tests, medium
              ╲╲╲╲╲╲╲╲╲╲╲
        ╲╲╲╲╲╲╲╲╲╲╲╲╲╲╲╲╲╲╲    Unit
        ╲       ╲      ╲    ╲   - Block executors (mocked deps)
        ╲       ╲      ╲    ╲   - Template resolver
        ╲       ╲      ╲    ╲   - Locator resolver
        ╲       ╲      ╲    ╲   - Crypto (KDF, AES round-trip)
        ╲       ╲      ╲    ╲   - State machine (recorder)
        ╲╲╲╲╲╲╲╲╲╲╲╲╲╲╲╲╲╲╲╲╲   ~300 tests, fast
```

### Tools

- **Unit**: Vitest (fast, ESM-first, native TypeScript).
- **Component**: Vitest + Testing Library (React).
- **Integration**: Vitest dengan SQLite in-memory + mocked sub-processes.
- **E2E**: Playwright Test untuk Renderer; Spectron-style untuk Electron lifecycle.
- **Type checking**: `tsc --noEmit` di CI sebagai gate.

### Critical Test Scenarios

Selalu di-cover:
1. Crypto round-trip: derive key → encrypt → decrypt → match plaintext.
2. Workflow save → load → run produces same output (deterministic).
3. Per-block output handle routing: 5+ skenario branching.
4. Template resolver: nested access, filter chain, missing var (lenient + strict).
5. Locator multi-strategy fallback: simulate strategy 1 fail → 2 fail → 3 success.
6. Crash recovery: simulasi kill engine mid-run → restart → resume from checkpoint.
7. UIA helper restart: kill child process → engine pakai blok UIA → expect auto-restart.
8. Recorder mode auto-switch: simulasi window focus change → expect mode flip.
9. Sub-workflow recursion guard: A→B→A loop → throw setelah maxDepth.
10. Schedule overlap: 4 schedule sama waktu, max 3 concurrent → expect 1 antri.

### Property-based testing

Pakai `fast-check` untuk:
- Template parser (input random string → no crash, output stable).
- Schema validation (random params object → either pass or throw ValidationError, never crash).

> Property tests akan ditandai jelas di CI dengan label `[property]`. Mereka stochastic — jika fail di CI, tinjau seed yang dilaporkan untuk repro.

### Manual Test Matrix (sebelum release)

| Skenario | Frequency |
|----------|-----------|
| Onboarding 6-step end-to-end | Every release |
| Element picker web (Chrome) | Every release |
| Element picker win (Notepad, Discord) | Every release |
| Recorder tri-mode auto-switch | Every release |
| BitBrowser open profile + click | Every release |
| Schedule run + notification | Every release |
| Backup + Restore round-trip | Every release |
| Auto-update happy path | Pre-release stable |
| Multi-monitor image matching | Pre-release stable |

## File Structure (Monorepo)

Memakai **pnpm workspaces** untuk monorepo, hindari Lerna karena overhead-nya tidak perlu untuk skala ini.

```
automation/
├── pnpm-workspace.yaml
├── package.json                    # root: workspace + dev scripts
├── tsconfig.base.json              # shared TS config
├── electron-builder.yml            # production build config
├── .github/workflows/              # CI: build, test, release
│
├── apps/
│   ├── main/                       # Electron Main process
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── index.ts            # entry: app lifecycle
│   │       ├── ipc/
│   │       │   ├── router.ts
│   │       │   ├── handlers/       # one file per domain
│   │       │   │   ├── workflow.ts
│   │       │   │   ├── run.ts
│   │       │   │   ├── recorder.ts
│   │       │   │   ├── account.ts
│   │       │   │   ├── schedule.ts
│   │       │   │   ├── settings.ts
│   │       │   │   ├── secret.ts
│   │       │   │   ├── picker.ts
│   │       │   │   └── diagnostics.ts
│   │       │   └── events.ts       # Main → Renderer push
│   │       ├── services/
│   │       │   ├── workflow-service.ts
│   │       │   ├── run-service.ts
│   │       │   ├── recorder-service.ts
│   │       │   ├── account-service.ts
│   │       │   ├── schedule-service.ts
│   │       │   ├── secret-service.ts
│   │       │   ├── settings-service.ts
│   │       │   ├── notification-service.ts
│   │       │   └── backup-service.ts
│   │       ├── engine/
│   │       │   ├── execution-engine.ts
│   │       │   ├── block-registry.ts
│   │       │   ├── template-resolver.ts
│   │       │   ├── locator-resolver.ts
│   │       │   ├── variable-scope.ts
│   │       │   ├── checkpoint.ts
│   │       │   ├── errors.ts
│   │       │   └── blocks/
│   │       │       ├── web/
│   │       │       │   ├── click-element.ts
│   │       │       │   ├── type-text.ts
│   │       │       │   └── ...
│   │       │       ├── win/
│   │       │       ├── desktop/
│   │       │       ├── control/
│   │       │       ├── data/
│   │       │       ├── trigger/
│   │       │       ├── notification/
│   │       │       ├── integration/
│   │       │       └── interactive/
│   │       ├── adapters/
│   │       │   ├── playwright-adapter.ts
│   │       │   ├── uia-bridge.ts
│   │       │   ├── desktop-adapter.ts        # uiohook + nut-js + sharp + opencv
│   │       │   ├── ocr-adapter.ts            # tesseract.js
│   │       │   ├── http-adapter.ts
│   │       │   ├── imap-adapter.ts
│   │       │   ├── captcha-adapter.ts
│   │       │   ├── bitbrowser-adapter.ts
│   │       │   ├── adspower-adapter.ts
│   │       │   ├── sheets-adapter.ts
│   │       │   ├── totp-adapter.ts
│   │       │   ├── pdf-adapter.ts
│   │       │   └── excel-adapter.ts
│   │       ├── infra/
│   │       │   ├── db/
│   │       │   │   ├── connection.ts
│   │       │   │   ├── migrations/
│   │       │   │   │   ├── 001_initial.sql
│   │       │   │   │   └── ...
│   │       │   │   └── repositories/
│   │       │   │       ├── workflow-repo.ts
│   │       │   │       ├── run-repo.ts
│   │       │   │       ├── account-repo.ts
│   │       │   │       └── ...
│   │       │   ├── crypto/
│   │       │   │   ├── kdf.ts                # argon2id wrapper
│   │       │   │   ├── aes-gcm.ts
│   │       │   │   └── secret-vault.ts
│   │       │   ├── process-supervisor.ts
│   │       │   ├── webhook-server.ts
│   │       │   ├── scheduler.ts              # node-cron wrapper
│   │       │   ├── tray.ts
│   │       │   ├── global-shortcut.ts
│   │       │   ├── auto-updater.ts
│   │       │   └── logger.ts                  # winston + rotation
│   │       └── recorder/
│   │           ├── recorder-orchestrator.ts
│   │           ├── web-recorder.ts            # CDP injection
│   │           ├── win-recorder.ts            # via UIA helper
│   │           ├── macro-recorder.ts          # uiohook
│   │           ├── active-window-monitor.ts
│   │           └── post-processor.ts          # raw events → blocks
│   │
│   ├── renderer/                  # React app
│   │   ├── package.json
│   │   ├── vite.config.ts
│   │   ├── index.html
│   │   ├── tailwind.config.ts
│   │   └── src/
│   │       ├── main.tsx
│   │       ├── app.tsx
│   │       ├── routes/
│   │       │   ├── workflows/
│   │       │   ├── editor/
│   │       │   ├── accounts/
│   │       │   ├── schedules/
│   │       │   ├── logs/
│   │       │   └── settings/
│   │       ├── features/
│   │       │   ├── workflow-editor/
│   │       │   │   ├── canvas.tsx              # React Flow
│   │       │   │   ├── block-palette.tsx
│   │       │   │   ├── property-panel.tsx
│   │       │   │   ├── element-library-panel.tsx
│   │       │   │   ├── variable-panel.tsx
│   │       │   │   ├── nodes/                  # custom React Flow node renderers per block
│   │       │   │   ├── handles/                # custom handle component
│   │       │   │   └── toolbar.tsx
│   │       │   ├── recorder/
│   │       │   │   ├── control-bar.tsx         # always-on-top floating window
│   │       │   │   └── review-modal.tsx
│   │       │   ├── element-picker/
│   │       │   │   ├── overlay.tsx
│   │       │   │   └── highlight.tsx
│   │       │   ├── accounts-table/
│   │       │   │   ├── table.tsx               # TanStack Table virtualized
│   │       │   │   ├── column-editor.tsx
│   │       │   │   └── import-wizard.tsx
│   │       │   ├── run-logs/
│   │       │   │   ├── timeline.tsx
│   │       │   │   └── filters.tsx
│   │       │   ├── settings/
│   │       │   │   ├── general-tab.tsx
│   │       │   │   ├── browser-tab.tsx
│   │       │   │   ├── hotkeys-tab.tsx
│   │       │   │   ├── notifications-tab.tsx
│   │       │   │   ├── anti-detect-tab.tsx
│   │       │   │   ├── api-keys-tab.tsx
│   │       │   │   ├── webhook-server-tab.tsx
│   │       │   │   ├── security-tab.tsx
│   │       │   │   ├── storage-tab.tsx
│   │       │   │   └── about-tab.tsx
│   │       │   ├── interactive-dialog/
│   │       │   │   └── dialog-host.tsx          # always-on-top window for blok dialog
│   │       │   ├── onboarding/
│   │       │   │   └── wizard.tsx
│   │       │   └── tray-bridge/
│   │       │       └── tray-actions.ts          # responds to events
│   │       ├── stores/
│   │       │   ├── workflow-store.ts            # Zustand
│   │       │   ├── run-store.ts
│   │       │   ├── settings-store.ts
│   │       │   ├── recorder-store.ts
│   │       │   └── session-store.ts             # vault locked/unlocked
│   │       ├── ipc/
│   │       │   └── client.ts                    # type-safe wrapper around window.ipc
│   │       ├── i18n/
│   │       │   ├── en.json
│   │       │   └── id.json
│   │       └── components/                      # shadcn/ui-based shared
│   │
│   └── preload/                   # Electron preload bridge
│       ├── package.json
│       └── src/
│           └── index.ts                         # exposes window.ipc with contextBridge
│
├── packages/
│   ├── shared-types/              # types used in both Main + Renderer
│   │   ├── package.json
│   │   └── src/
│   │       ├── ipc-contract.ts
│   │       ├── block.ts
│   │       ├── workflow.ts
│   │       ├── locator.ts
│   │       ├── account.ts
│   │       ├── run.ts
│   │       └── settings.ts
│   ├── block-schemas/             # standalone Zod schemas (importable from anywhere)
│   │   └── src/
│   │       └── ...
│   └── i18n-keys/                 # generated keys for type-safe t()
│
└── helpers/
    └── uia-helper/                # C# .NET 8 project
        ├── UIAHelper.csproj
        ├── Program.cs                            # entry, JSON-RPC stdio loop
        ├── Rpc/
        │   ├── JsonRpcServer.cs
        │   ├── Methods/
        │   │   ├── WindowMethods.cs
        │   │   ├── ElementMethods.cs
        │   │   ├── PickerMethods.cs
        │   │   └── EventMethods.cs
        │   └── Notifications.cs
        ├── Locators/
        │   ├── LocatorResolver.cs
        │   ├── AutomationIdStrategy.cs
        │   ├── NameControlTypeStrategy.cs
        │   └── XPathUiaStrategy.cs
        ├── Picker/
        │   └── ElementPicker.cs                  # crosshair overlay window
        ├── Events/
        │   └── EventSubscriber.cs                # FlaUI event → notification
        └── publish.sh                            # build self-contained win-x64
```

## Tech Stack Final (Locked)

```yaml
# Runtime & Framework
electron: ^32.0.0
electron-builder: ^25.0.0
electron-updater: ^6.3.0
node: 20 LTS

# Renderer
react: ^18.3.0
react-router-dom: ^6.27.0
react-flow: '@xyflow/react' ^12.3.0
zustand: ^5.0.0
@tanstack/react-query: ^5.59.0
@tanstack/react-table: ^8.20.0
tailwindcss: ^3.4.0
shadcn-ui: latest                 # via copy-paste pattern, not npm dep
lucide-react: ^0.450.0
react-hook-form: ^7.53.0
zod: ^3.23.0
i18next: ^23.15.0
react-i18next: ^15.0.0
date-fns: ^4.1.0
clsx + tailwind-merge: latest

# Build
vite: ^5.4.0
@vitejs/plugin-react: ^4.3.0
typescript: ^5.6.0

# Engine — Web
playwright-core: ^1.48.0           # only core, browsers downloaded separately
@playwright/browser-chromium: ^1.48.0   # bundle Chromium

# Engine — Win (UIA bridge)
# C# helper builds .NET 8 self-contained binary, ~30MB
# FlaUI.UIA3 ^4.0

# Engine — Desktop
uiohook-napi: ^2.0.0               # global keyboard/mouse events
@nut-tree-fork/nut-js: ^4.2.0      # human-like mouse movements (fork yang maintained)
sharp: ^0.33.0                     # image processing
@u4/opencv4nodejs: ^7.0.0          # template matching (prebuilt binaries)
tesseract.js: ^5.1.0               # OCR (eng + ind)
active-win: ^8.2.0                 # active window detection

# Engine — Data
better-sqlite3: ^11.3.0
@node-rs/argon2: ^2.0.0            # native, fast Argon2id
node-cron: ^3.0.3
imapflow: ^1.0.180                 # IMAP client modern
mailparser: ^3.7.0
pdfjs-dist: ^4.7.0                 # PDF text extraction
exceljs: ^4.4.0
nodemailer: ^6.9.0
otplib: ^12.0.1                    # TOTP
got: ^14.4.0                       # HTTP client (lighter than axios)
fast-csv: ^5.0.0
cheerio: ^1.0.0                    # HTML parsing
googleapis: ^144.0.0               # Google Sheets

# Engine — Integration
axios: ^1.7.0                      # for BitBrowser/AdsPower/Captcha REST

# Server
fastify: ^5.0.0                    # webhook server

# Validation & Schema
zod: ^3.23.0

# Logging
winston: ^3.15.0
winston-daily-rotate-file: ^5.0.0

# Testing
vitest: ^2.1.0
@testing-library/react: ^16.0.0
@testing-library/user-event: ^14.5.0
playwright: ^1.48.0                # E2E
fast-check: ^3.22.0                # property-based

# Dev tooling
eslint: ^9.12.0
prettier: ^3.3.0
husky: ^9.1.0
lint-staged: ^15.2.0
```

## Performance Considerations

### Editor Canvas (Req 19.4)

Target: 200+ node smooth.

- React Flow `onlyRenderVisibleElements: true`.
- Memoize node renderer components dengan `React.memo` + custom equality.
- Debounce property panel updates (200ms) sebelum save state.
- Virtualize Element Library list dan Variable list (TanStack Virtual).
- Pakai web worker untuk fuzzy search palette saat user mengetik (Fuse.js).

### Database Query (Req 19.5)

Target: list 1000 runs <200ms.

- Index pada `(workflow_id, started_at DESC)` untuk run list.
- Pagination wajib (default 50 per page).
- `JSON1` extension better-sqlite3 untuk filter di field JSON.
- WAL mode + `PRAGMA cache_size = -20000` (20MB cache).

### Block Execution Overhead (Req 19.2)

Target: <50ms per block (di luar action time).

- Avoid spawn process per block; reuse Playwright context dan UIA helper.
- Template resolution di-compile sekali, hasilnya reusable jika params tidak berubah antar iterasi.
- Log entry write batched (flush per 10 entries atau 500ms idle).
- Run state checkpoint async, tidak block next block.

### Memory (Req 19.3)

Target idle <500MB, heavy <1.5GB.

- Renderer DevTools dimatikan di production build.
- Limit Playwright context: max 5 concurrent (configurable).
- Stream screenshot ke disk; jangan keep di memory > 1.
- Tesseract worker di-spawn lazy dan di-terminate setelah idle 60s.
- SQLite cache size dibatasi 20MB.

### Bundle Size (Req 19.6)

Target <250MB.

- Playwright Chromium ~120MB (unavoidable).
- .NET self-contained UIA helper ~30MB.
- Tesseract trained data per language ~12MB × 2 = 24MB.
- Sisa: Electron runtime + app code ~70MB.
- electron-builder dengan `compression: maximum` + ASAR + `ignore` untuk dev deps.
- Lazy-load Tesseract trained data: download saat user pilih bahasa OCR pertama kali (turunkan installer ke ~210MB).

### Sub-Process Pre-Warm Strategy

Sub-process spawn lazy default punya UX trade-off: blok pertama yang butuh process (mis. UIA atau Playwright) bakal terasa lag 500ms-1s saat first-run. Untuk menghindari first-run lag tanpa overhead permanent, pakai **opt-in pre-warm**.

- Settings → General → toggle **"Pre-warm engines on startup"** (default ON).
- Saat app finish loading (after window ready), `ProcessSupervisor` spawn UIA helper dan satu Playwright manager idle.
- Pre-warm tidak buka browser context — hanya spawn proses dan ping system.ping → siap menerima command.
- Pre-warm di-throttle 2 detik setelah app ready supaya tidak menambah cold-start time (Req 19.1 target <3s).
- Memory cost pre-warm: ~80MB total (UIA 50MB + Playwright manager 30MB tanpa browser). Acceptable trade-off untuk responsiveness.
- User dapat disable kalau low-end machine; pertama kali blok dipakai akan spawn lazy seperti default Automa.

Selama runtime, supervisor tetap monitor:
- Idle timeout: kalau Playwright manager idle >10 menit dan tidak ada workflow run, bisa di-shutdown untuk free memory (configurable, default OFF supaya next run cepat).
- UIA helper di-keep alive selalu (kecuali user explicit quit) karena spawn lebih mahal (~600ms .NET cold start).

### Memory Budget Guard untuk Parallel Concurrency

Loop Profiles dengan concurrency tinggi (mis. 10 BitBrowser profile bersamaan) bisa habiskan 5-10GB RAM dan menyebabkan OS thrashing. Engine wajib check memory sebelum spawn paralel dan downgrade kalau perlu.

```typescript
class MemoryGuard {
  // Heuristic: setiap browser context ~300-500MB, setiap UIA-heavy run ~50MB
  static readonly PROFILE_MEM_ESTIMATE_MB = 500;
  static readonly MIN_FREE_MEM_RESERVE_MB = 1024;  // jangan ambil semua RAM

  async getRecommendedConcurrency(requested: number, perTaskMb: number): Promise<{ allowed: number; downgraded: boolean; reason?: string }> {
    const totalMb = os.totalmem() / 1024 / 1024;
    const freeMb = os.freemem() / 1024 / 1024;
    const usableMb = freeMb - this.MIN_FREE_MEM_RESERVE_MB;
    if (usableMb <= 0) return { allowed: 1, downgraded: true, reason: 'system memory critical' };

    const maxByMemory = Math.floor(usableMb / perTaskMb);
    const allowed = Math.max(1, Math.min(requested, maxByMemory));
    return {
      allowed,
      downgraded: allowed < requested,
      reason: allowed < requested ? `memory budget allows ${allowed}/${requested}` : undefined,
    };
  }
}
```

Diterapkan di:
- `Loop Profiles` dengan concurrency >1.
- `Parallel Branch` dengan branch >2 yang melibatkan blok web.
- `Loop Accounts` dengan parallel concurrency.

Saat downgrade:
- Log warning ke run log.
- Notify Renderer via event `run.warning` untuk dirender di run timeline UI.
- Eksekusi tetap jalan dengan concurrency yang aman.

## Security Considerations

### Threat Model

Asumsi: penyerang punya akses fisik ke mesin user (worst case: laptop hilang). Tujuan: data sensitif (private key, password, seed phrase) tidak terbaca tanpa master password.

Out of scope: protection against malicious code yang sudah dapat root di OS — kalau OS sudah compromised, semua RPA tool juga akan compromised.

### Crypto Implementation

```typescript
// Master password flow
interface KdfParams {
  algorithm: 'argon2id';
  salt: string;            // base64, 16 bytes random per user
  memCost: number;         // 65536 KiB = 64MB
  timeCost: number;        // 3 iterations
  parallelism: number;     // 4 threads
}

function deriveKey(password: string, params: KdfParams): Uint8Array {
  return argon2.hash({
    password, salt: params.salt,
    type: 'id',
    memoryCost: params.memCost, timeCost: params.timeCost,
    parallelism: params.parallelism,
    hashLength: 32,
    raw: true,
  });
}

// Verifier (untuk login check tanpa decrypt seluruh vault)
function makeVerifier(key: Uint8Array): Uint8Array {
  return blake2b(concat(key, "automation-verifier-v1"));
}

// Encryption per secret
interface SecretBlob { ciphertext, nonce, authTag }
function encrypt(plaintext: string, key: Uint8Array): SecretBlob {
  const nonce = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, nonce);
  // ...
}
```

Master key **hanya disimpan di memory** saat session aktif; clear saat lock atau quit.

### Secret Lifecycle di Engine

- Saat blok pakai `{{secret.<name>}}` di template → resolver fetch dari secrets table → decrypt with masterKey → substitusi ke params.
- Saat input di-log: scan params untuk pattern `<encrypted>` atau path key yang tagged secret → mask jadi `***` di log.
- Account row dengan kolom type `secret`: stored encrypted in `accounts.data_json` sebagai `{ "private_key": { "_encrypted": "base64-blob", "_nonce": "..." } }`.

### Auto-Lock

- Idle timer di Renderer (default 30 min); reset on user interaction.
- Saat lock: clear masterKey from memory, emit `system.lockChanged: true`.
- Schedule run yang butuh secret → kalau locked, fail dengan `VaultLocked` dan kirim notif "workflow X butuh unlock".

### Webhook Hardening

- Bind `127.0.0.1` default; warning eksplisit kalau user pilih `0.0.0.0`.
- Shared secret token diterima via header `X-Automation-Token`; konstan-time compare.
- Rate limit per workflowId (default 60 request/min).
- Body size limit 1MB.

### Dependency Hygiene

- Pin exact versions di package.json untuk deps native + crypto.
- `npm audit` di CI; fail build kalau ada high/critical.
- Quarterly review untuk update dependencies.

### Workflow Sharing

- Export strip semua secret → diganti placeholder `<SECRET:name>`.
- Import deteksi placeholder → tampilkan dialog "Workflow ini butuh N secret. Setup di Account / Settings sebelum run."
- Tidak ada cara workflow JSON membawa nilai sensitif.


## Implementation Notes per Sub-System

### Web Page State Management (Frame & Tab)

Page object identification dan stateful context sangat penting karena workflow web modern jarang single-frame single-tab. Engine harus track state ini secara eksplisit.

**`webPageObject` shape (di run scope):**

```typescript
interface WebPageObject {
  pageId: string;                // opaque ID dari PlaywrightManager
  contextId: string;             // browser context (BitBrowser profile / launched browser)
  currentFrameId: string;        // 'main' default; berubah saat Switch Frame
  url: string;                   // last known URL
  title: string;
  attachedAt: string;            // ISO timestamp
  blockResourcesPatterns?: string[];
  proxyConfig?: ProxyConfig;
  dialogHandler?: DialogHandlerConfig;
}
```

**Frame state tracking:**

- Setiap blok web punya parameter `webPage` di params; default value resolve ke `$currentWebPage` di run scope (lihat Cross-Tab di bawah).
- Blok web operation memakai `webPageObject.currentFrameId` untuk menentukan frame target di Playwright.
- Blok `Switch Frame`:
  1. Resolve frame Playwright via locator (selector / index / id).
  2. Update `webPageObject.currentFrameId` ke frame ID baru.
  3. Push prev frameId ke `frameStack` (untuk nested frame switching).
- Blok `Switch to Main Frame`: pop / clear `frameStack`, set `currentFrameId = 'main'`.
- Engine wajib log warning di run log saat workflow finalize jika `currentFrameId !== 'main'` (kemungkinan user lupa switch back).
- Saat Loop Elements iterasi → frame state TIDAK berubah (operasi loop-local di parent frame).

**Cross-Tab state:**

Workflow seringkali butuh interaksi multi-tab (mis. login di tab A, action di tab B). Engine track tab aktif via:

```typescript
interface RunScope {
  $currentWebPage: WebPageObject;     // tab yang sedang dipakai default
  $webPages: Map<string, WebPageObject>; // semua tab yang dibuat workflow ini
  // ...
}
```

Aturan:
- Blok `New Tab` / `New Window` / `Get Active Tab` / `BitBrowser Open Profile` membuat `WebPageObject` baru, push ke `$webPages`, dan **set sebagai `$currentWebPage`**.
- Blok `Switch Tab` cari page di `$webPages` by ID atau URL pattern, update `$currentWebPage`.
- Setiap blok web yang param `webPage` kosong → resolve ke `$currentWebPage`.
- Setiap blok web yang param `webPage` ber-template (`{{savedPageRef}}`) → resolve ke specific page object.
- `Close Tab` remove dari `$webPages`; jika yang ditutup adalah `$currentWebPage`, set fallback ke page terakhir di stack (atau null kalau habis).
- Saat workflow selesai (dengan opsi `autoCloseOnEnd`), semua remaining `$webPages` di-close.

**Implication ke blok BitBrowser/AdsPower:**

`Loop Profiles` per-iterasi:
1. Open profile → CDP attach → set `$currentWebPage` ke page object dari profile.
2. Eksekusi sub-tree dengan scope.
3. Close profile → clear `$currentWebPage` + `$webPages`.

Cross-iteration tidak share page state (isolated per akun, sesuai semantik farming).

### Engine: Output Handle Routing

Edge dari output handle apapun bisa fan-out (multiple targets). Engine pakai breadth-first traversal dengan deduplication berdasarkan `(nodeId, contextSignature)` untuk hindari re-execution di skenario join.

Untuk Loop:
- Handle `iterate` enqueue body sub-tree dengan scope `loopData = items[i], loopIndex = i`.
- Setelah body selesai (semua leaf reached), engine increment counter dan enqueue lagi sampai `i === items.length`.
- Setelah selesai, handle `done` aktif.
- `Break Loop` set flag `loopShouldExit` di scope; loop check sebelum next iteration.
- `Continue Loop` skip remainder body, langsung ke iterate berikutnya.

Untuk Try/Catch:
- Engine tracks "try-frame" stack saat masuk ke handle `try`.
- Ada error di sub-tree → unwind sampai frame Try terdekat, route ke handle `catch` dengan `caughtError` di scope.
- Tanpa error → skip catch branch (tidak dieksekusi).

Untuk Sub-Workflow:
- Spawn nested executeRun dengan scope baru terisolasi.
- Inputs di-bind: parent params → child global vars sesuai input schema.
- Outputs di-bind balik: child final var (per output schema) → parent `previousData.<outputName>`.
- Recursion guard: count depth di run state; throw kalau >maxDepth.

### Loop Elements: Caching & Stale Recovery

`Loop Elements (foreach)` perlu strategi khusus untuk performa di list besar (50+ element) tanpa kehilangan resilience saat DOM berubah mid-loop.

**Algoritma:**

```typescript
async function executeLoopElements(ctx: ExecutionContext, params: LoopElementsParams) {
  const page = ctx.adapters.playwright.getPage(params.webPage.pageId);

  // Step 1: Initial query — cache element handles
  let handles: ElementHandle[] = await page.$$(params.selector);
  ctx.logger.info(`Loop Elements: cached ${handles.length} handles`);

  for (let i = 0; i < handles.length; i++) {
    const scope = ctx.variables.pushScope({
      loopItem: handles[i],          // raw handle reference
      loopIndex: i,
      loopTotal: handles.length,
    });

    try {
      // Step 2: Verify handle still valid before use
      const isAttached = await handles[i].evaluate(el => el.isConnected).catch(() => false);

      if (!isAttached) {
        // Step 3: Stale handle — re-query and try to find equivalent by index
        ctx.logger.warn(`Loop Elements: handle ${i} stale, re-querying`);
        handles = await page.$$(params.selector);
        if (i >= handles.length) {
          ctx.logger.error(`Loop Elements: re-query returned fewer (${handles.length}), aborting at ${i}`);
          break;
        }
        // Continue with new handle at same index
      }

      // Step 4: Execute body sub-tree
      ctx.scope.loopItem = handles[i];
      await executeSubTree(ctx, params.bodyNodeId);

      if (ctx.scope.loopShouldExit) break;       // Break Loop signal
      if (ctx.scope.loopShouldContinue) {        // Continue Loop signal
        ctx.scope.loopShouldContinue = false;
        continue;
      }
    } finally {
      ctx.variables.popScope();
    }
  }

  // Step 5: Dispose handles to free memory
  await Promise.all(handles.map(h => h.dispose().catch(() => {})));
}
```

**Trade-offs:**
- Cache handle sekali → cepat (tidak re-query setiap iterasi).
- `isConnected` check ringan (Playwright native) sebelum tiap iterasi → catch DOM mutation.
- Stale → re-query selector → continue dengan asumsi index sama (best-effort, log warning kalau jumlah berubah).
- Memory bounded: max 1000 handles cached default; >1000 trigger warning + auto-paginate (loop in batches of 1000).

**Hard cap:** 10000 elements per loop. Lebih dari itu → throw `LoopElementsTooManyResults` dengan saran user pakai filter selector lebih ketat.

### Recorder: Locator Generation Algorithm

Saat Web Mode capture event click, locator di-generate dengan **scoring-based selection** untuk memastikan locator stabil. Strategi yang lemah tetap disimpan sebagai fallback, tapi yang kuat dipilih sebagai primary.

```typescript
interface ScoredStrategy {
  strategy: LocatorStrategy;
  score: number;       // higher = more stable
  reason: string;      // for debug log
}

const SELECTOR_SCORES = {
  HAS_TESTID: 100,
  HAS_STABLE_ID: 90,
  HAS_ARIA_LABEL: 80,
  HAS_ROLE_PLUS_NAME: 75,
  HAS_DATA_ATTR: 70,
  HAS_SEMANTIC_TAG: 60,    // button, a, input
  HAS_TEXT_CONTENT: 55,
  HAS_STABLE_CLASS: 50,
  HAS_GENERATED_CLASS: 10, // CSS-in-JS hash
  USES_NTH_CHILD: -30,     // penalty
  TOO_DEEP_PATH: -20,      // > 5 levels
  ID_LOOKS_GENERATED: -40, // contains UUID/hash pattern
} as const;

function isGeneratedClassHash(className: string): boolean {
  // CSS-in-JS pattern: 6+ chars random alphanumeric, often starts with letter
  // Examples: "_a3xZ9", "css-1k7gy44", "sc-hKwDye", "MuiButton-root-1234"
  const patterns = [
    /^_[a-zA-Z0-9]{5,}$/,          // styled-components
    /^css-[a-zA-Z0-9]{4,}$/,       // emotion
    /^sc-[a-zA-Z]{6,}$/,           // styled-components SC variant
    /^[a-zA-Z]+-\d{4,}$/,          // Material-UI numeric suffix
    /^[a-z][a-zA-Z0-9]{8,}$/,      // generic hash-like
  ];
  return patterns.some(p => p.test(className));
}

function isGeneratedId(id: string): boolean {
  return /^[a-z0-9]{8,}-[a-z0-9-]+$/i.test(id) ||  // UUID-ish
         /^_id_\d+$/.test(id) ||                    // framework auto-id
         /^react-/.test(id);
}

function generateWebLocators(element: Element): LocatorStrategy[] {
  const scored: ScoredStrategy[] = [];

  // 1. data-testid (most stable, intent-driven)
  const testId = element.getAttribute('data-testid');
  if (testId) {
    scored.push({
      strategy: { type: 'data-testid', value: testId },
      score: SELECTOR_SCORES.HAS_TESTID,
      reason: 'data-testid attribute present',
    });
  }

  // 2. id — only if unique AND not auto-generated
  if (element.id && document.querySelectorAll(`#${CSS.escape(element.id)}`).length === 1) {
    const score = isGeneratedId(element.id)
      ? SELECTOR_SCORES.HAS_STABLE_ID + SELECTOR_SCORES.ID_LOOKS_GENERATED
      : SELECTOR_SCORES.HAS_STABLE_ID;
    scored.push({
      strategy: { type: 'id', value: element.id },
      score,
      reason: isGeneratedId(element.id) ? 'id present but looks generated' : 'unique stable id',
    });
  }

  // 3. ARIA label / role+name (semantic)
  const ariaLabel = element.getAttribute('aria-label');
  if (ariaLabel) {
    const cssAria = `[aria-label="${ariaLabel}"]`;
    if (document.querySelectorAll(cssAria).length === 1) {
      scored.push({
        strategy: { type: 'css', value: cssAria },
        score: SELECTOR_SCORES.HAS_ARIA_LABEL,
        reason: 'unique aria-label',
      });
    }
  }
  const role = element.getAttribute('role') || implicitRole(element);
  const accessibleName = computeAccessibleName(element);
  if (role && accessibleName) {
    scored.push({
      strategy: { type: 'css', value: `[role="${role}"]` },  // engine will further match by name
      score: SELECTOR_SCORES.HAS_ROLE_PLUS_NAME,
      reason: 'semantic role + accessible name',
    });
  }

  // 4. Other data-* attributes (semantic intent)
  for (const attr of element.attributes) {
    if (attr.name.startsWith('data-') && attr.name !== 'data-testid' && attr.value) {
      const sel = `[${attr.name}="${attr.value}"]`;
      if (document.querySelectorAll(sel).length === 1) {
        scored.push({
          strategy: { type: 'css', value: sel },
          score: SELECTOR_SCORES.HAS_DATA_ATTR,
          reason: `unique data attribute ${attr.name}`,
        });
      }
    }
  }

  // 5. Unique CSS path with stable class filter
  const stableClasses = Array.from(element.classList).filter(c => !isGeneratedClassHash(c));
  if (stableClasses.length > 0) {
    const cssPath = computeUniqueCssPath(element, { preferClasses: stableClasses, maxDepth: 5 });
    let score = SELECTOR_SCORES.HAS_STABLE_CLASS;
    if (cssPath.includes(':nth-child')) score += SELECTOR_SCORES.USES_NTH_CHILD;
    if (cssPath.split(/\s|>/).length > 5) score += SELECTOR_SCORES.TOO_DEEP_PATH;
    scored.push({
      strategy: { type: 'css', value: cssPath },
      score,
      reason: 'css path with stable classes',
    });
  }

  // 6. Text content for semantic tags (button/link)
  if (['BUTTON', 'A'].includes(element.tagName) && element.textContent?.trim()) {
    const text = element.textContent.trim().slice(0, 80);
    scored.push({
      strategy: { type: 'text', value: text, exact: true },
      score: SELECTOR_SCORES.HAS_TEXT_CONTENT,
      reason: 'semantic button/link with text',
    });
  }

  // 7. XPath fallback (always provided as safety net)
  scored.push({
    strategy: { type: 'xpath', value: computeXPath(element) },
    score: 30,
    reason: 'xpath fallback',
  });

  // 8. Shadow DOM piercing if needed (overrides priority by adding to top)
  if (isInsideShadowRoot(element)) {
    const piercePath = computePiercePath(element);
    scored.unshift({
      strategy: { type: 'css', value: piercePath, pierceShadow: true },
      score: 95,
      reason: 'inside shadow root, pierce required',
    });
  }

  // Sort by score desc, dedupe, return strategy only
  scored.sort((a, b) => b.score - a.score);
  return scored.map(s => s.strategy);
}
```

Win Mode (UIA):

```csharp
List<LocatorStrategy> GenerateWinLocators(AutomationElement element) {
  var strategies = new List<LocatorStrategy>();
  // 1. AutomationId (most stable; some apps generate, but rule: not GUID-like)
  if (!string.IsNullOrEmpty(element.AutomationId) && !IsGuidLike(element.AutomationId))
    strategies.Add(new AutomationIdStrategy(element.AutomationId));

  // 2. Name + ControlType (semantic, stable for buttons/menus)
  if (!string.IsNullOrEmpty(element.Name))
    strategies.Add(new NameControlTypeStrategy(element.Name, element.ControlType));

  // 3. XPath UIA (parent traversal as fallback)
  strategies.Add(new XPathUiaStrategy(BuildUiaXPath(element)));

  return strategies;
}

bool IsGuidLike(string s) => System.Guid.TryParse(s, out _);
```

### Recorder: Mode Detection

Active window monitor poll:

```typescript
class ActiveWindowMonitor {
  private interval: NodeJS.Timeout;
  private lastWindowId: number | null = null;

  start(callback: (info: WindowInfo) => void) {
    this.interval = setInterval(async () => {
      const info = await activeWin();
      if (info?.id === this.lastWindowId) return;
      this.lastWindowId = info?.id ?? null;
      callback({
        id: info.id,
        title: info.title,
        owner: info.owner,
        bounds: info.bounds,
        // determine mode capability
        isChromium: this.detectChromium(info.owner.path),
        hasUIA: await this.uiaBridge.checkWindowSupportsUIA(info.id),
      });
    }, 200);
  }

  detectChromium(processPath: string): boolean {
    // detect: chrome.exe, msedge.exe, brave.exe, BitBrowser.exe (whitelist)
  }
}
```

Mode resolution:
1. `isChromium === true` → Web Mode (need CDP attach via debug port; pre-requisite: tab di Chromium target sudah punya `--remote-debugging-port` atau di-attach via lain).
2. `hasUIA === true` → Win Mode.
3. fallback → Macro Mode.

Saat user override manual ke specific mode, monitor masih jalan tapi callback tidak trigger switch.

### Element Picker: Implementation

**Web (CDP) — pakai `Runtime.addBinding` (bukan console hijack):**

Komunikasi page → Main pakai CDP binding (clean & type-safe), bukan `Runtime.consoleAPICalled`. Lifecycle:

1. Saat `picker.start` di-trigger:
   - Call CDP `Runtime.addBinding({ name: '__automation_emit__' })` — ini expose function `__automation_emit__(json)` di window page.
   - Listen ke event `Runtime.bindingCalled` di Main → parse JSON payload → forward ke Renderer via IPC.
2. Inject picker script via `Page.addScriptToEvaluateOnNewDocument` (untuk survive navigation) DAN `Runtime.evaluate` (untuk inject ke page yang sudah load) — kedua-duanya supaya tab yang sudah aktif tetap dapat picker tanpa reload.
3. Picker script:
   - Buat container `<div>` di `document.body`.
   - Attach **closed Shadow DOM** ke container: `container.attachShadow({ mode: 'closed' })` — page CSS reset (`* { all: unset !important }`) tidak bisa nembus closed shadow root, overlay aman.
   - Render highlight box + crosshair cursor + helper label di dalam shadow root dengan inline `<style>` scoped ke shadow.
   - Bind global event listener (capture phase, `addEventListener('click', handler, true)`) untuk intercept klik sebelum page handler terpanggil; `event.stopImmediatePropagation()` cegah klik ke tombol asli.
   - `event.composedPath()[0]` ambil target real (handle shadow DOM piercing).
   - Generate locators (lihat `generateWebLocators` di section Recorder), kirim via `__automation_emit__(JSON.stringify({ type: 'pick', locators, screenshot: <base64> }))`.
4. ESC key di-handle dengan listener capture phase → emit `{ type: 'cancel' }` → Main panggil `Runtime.removeBinding` + remove script + cleanup container.
5. Picker mode juga inject "magnifier" mini overlay yang menampilkan label `<tag>#id.class` di dekat cursor real-time (UX detail dari Automa picker).

**Win (UIA — Overlay Window):**
- C# helper window dimulai sebagai always-on-top transparent overlay covering entire screen (pakai `WindowsAccessBridge` style; `WS_EX_TRANSPARENT | WS_EX_LAYERED`).
- Overlay tidak intercept input — input pass-through ke aplikasi target. Helper hanya track cursor position via `SetWinEventHook` atau polling 60Hz.
- Mouse hover → query `AutomationElement.FromPoint(cursor)` → draw highlight rectangle di overlay (DirectX layered window untuk performa).
- Click pertama → capture element, generate locators, send notification stdio ke Main, close overlay.
- ESC key di-handle via global hotkey (terdaftar selama picker aktif) → cancel.

Kedua picker pakai global hotkey `ESC` untuk cancel, registered via uiohook-napi di Main process.

### BitBrowser/AdsPower Integration Detail

**BitBrowser** API contract (dari docs publik):
```
POST /browser/open                  body: { id: profileId, args: [...] }
                                    res: { data: { ws, http, port } }
POST /browser/close                 body: { id }
GET  /browser/list                  res: { data: [{ id, name, group_id, ... }] }
GET  /browser/profile/list          res: { data: [...] }
POST /browser/update                body: { id, ... }
```

`ws` URL adalah CDP debug WebSocket → kita pakai `chromium.connectOverCDP(ws)`.

**AdsPower** API contract:
```
GET  /api/v1/browser/start?user_id=X&launch_args=[...]
                                    res: { data: { ws, debug_port } }
GET  /api/v1/browser/stop?user_id=X
GET  /api/v1/user/list&page_size=100
```

Adapter abstract:
```typescript
interface AntiDetectAdapter {
  listProfiles(filter?: ProfileFilter): Promise<Profile[]>;
  openProfile(id: string, options?: OpenOptions): Promise<{ cdpUrl: string; profileInfo: Profile }>;
  closeProfile(id: string): Promise<void>;
  testConnection(): Promise<{ ok: boolean; message?: string }>;
}
```

Loop Profiles workflow lifecycle:
1. Adapter listProfiles dengan filter.
2. Untuk setiap profil: openProfile → connectOverCDP → bind webPageObject ke scope → execute sub-tree → closeProfile (auto, configurable).
3. Error per-profile tidak menggagalkan loop (continue on error default).

### Scheduler Implementation

```typescript
class Scheduler {
  private cronJobs = new Map<string, CronJob>();

  async start() {
    const schedules = await this.repo.findEnabled();
    for (const s of schedules) this.register(s);
  }

  register(schedule: Schedule) {
    const job = cron.schedule(schedule.cronExpression, async () => {
      // Check concurrency limit
      const activeRuns = await this.runService.countRunning();
      const limit = await this.settings.get('general.maxConcurrentRuns', 3);
      if (activeRuns >= limit) {
        await this.queue.push(schedule);  // FIFO queue
        return;
      }
      // Trigger
      await this.runService.start({
        workflowId: schedule.workflowId,
        triggerType: 'schedule',
        triggerPayload: { scheduledAt: new Date().toISOString() },
      });
    }, { timezone: schedule.timezone });
    this.cronJobs.set(schedule.id, job);
    // update next_run_at di DB
  }
}
```

Queue overflow: max 50 pending; oldest dropped dengan log warning.

### Notification Default Channels

Settings `notifications` punya struktur:
```typescript
{
  enabled: true,
  channels: {
    telegram: { enabled, botToken, chatId },
    discord: { enabled, webhookUrl },
    systemToast: { enabled },
    sound: { enabled, preset: 'success', file?: string },
  },
  notifyOn: 'failure'  // 'success' | 'failure' | 'both'
}
```

Workflow override: `workflow.settings.notifications` (sama struktur). Engine resolve: workflow override > global default; kalau both disabled, tidak send.

Saat run finalize:
1. Check resolved notifications config.
2. Build message dari template: include workflow name, status, duration, error summary (kalau failed).
3. Fire-and-forget per channel; failures log only.

## Migration & Versioning Strategy

### Schema Migration

```typescript
class Migrator {
  async migrate(db: Database) {
    const currentVersion = db.pragma('user_version', { simple: true }) as number;
    const migrations = this.loadMigrations();  // sorted by version number
    for (const m of migrations) {
      if (m.version <= currentVersion) continue;
      db.transaction(() => {
        db.exec(m.sql);
        db.pragma(`user_version = ${m.version}`);
      })();
      log.info(`Migrated to v${m.version}: ${m.name}`);
    }
  }
}
```

File konvensi: `migrations/<num>_<name>.sql` dengan number 3-digit (`001_initial.sql`, `002_add_folders.sql`, ...).

### Workflow Format Versioning

`graph_json` di DB punya `schemaVersion: 1`. Saat read:
1. Detect version.
2. Apply transformer chain `v1 → v2 → ... → current`.
3. Kalau version > app supports → tampilkan error "newer version, please update Automation".

Export file punya `formatVersion: 1` di top level dengan logika serupa.

### Dependency Update Discipline

- Quarterly review.
- Critical security update — patch within 1 week.
- Breaking changes (electron, playwright) — test full E2E sebelum merge.

## Known Limitations (Transparent)

Beberapa limitasi teknis yang tidak bisa di-mitigasi penuh; user harus aware sebelum bangun workflow yang mengandalkan fitur-fitur ini.

### Proxy Set Mid-Run

Blok `Set Proxy (dynamic)` di Req 2.11 punya limitasi:
- **Yang bisa:** ganti proxy untuk **page object yang baru dibuat** (via `New Tab` atau `New Window`) sebelum navigasi pertama.
- **Yang tidak bisa:** ganti proxy untuk page object yang sudah ada koneksi aktif. Playwright bind proxy ke browser context, bukan per-request.
- **Workaround:** tutup tab → set proxy → buka tab baru. Engine wajib log warning kalau user pasang `Set Proxy` di tab yang sudah punya navigation history.

### Browser Recovery After Crash

Setelah app crash, page state (scroll position, form data, opened popups, in-flight network) hilang. Engine MARK blok web yang punya checkpoint dengan flag `browser-state-lost`; saat resume, blok itu otomatis di-skip dengan warning, dan workflow lanjut dari blok berikutnya. User dapat opt-in "restart browser" via konfigurasi onResume.

### CDP-only Browser Support

Otomasi web hanya untuk Chromium-based browser (Chrome, Edge, Brave, BitBrowser, AdsPower). Firefox dan Safari tidak didukung di MVP karena CDP coverage incomplete. User yang butuh Firefox harus pakai blok desktop (image matching + UIA fallback) — kurang reliable.

### UIA Tree Coverage

Beberapa aplikasi tidak expose UIA tree dengan baik:
- Game (DirectX/OpenGL native rendering, tanpa accessibility).
- Aplikasi Electron lama (sebelum v15) — UIA tree tidak lengkap.
- Aplikasi Java Swing (butuh Java Access Bridge yang tidak terinstal default).
- Aplikasi berbasis canvas/WebGL.

Untuk aplikasi-aplikasi ini, user harus pakai Macro Mode (image matching + koordinat) sebagai fallback. Recorder tri-mode otomatis switch saat detect, tapi reliability menurun.

### Recording Session Cap

Recording session tidak boleh lebih dari **30 menit** atau **2000 events**, mana yang dulu tercapai. Saat batas dicapai, recorder auto-stop dengan dialog "Maximum recording duration reached. Stop and review?". Mencegah workflow hasil rekam jadi >>1000 node yang lambat dijalankan engine.

### Schedule Drift di Sleep Mode

Schedule via `node-cron` tidak akan trigger saat OS sleep/hibernate. Saat resume, schedule yang missed di-run sekali (catch-up) hanya untuk schedule type `every X minutes` dan `every X hours`. Schedule daily/weekly/monthly tidak catch-up (jalankan di run berikutnya sesuai jadwal).

### IMAP Rate Limit dari Provider

Gmail/Outlook/Yahoo IMAP punya rate limit tidak terdokumentasi (mis. Gmail 2500 IMAP request/day per IP). Engine TIDAK track quota; user yang pakai IMAP heavy (signup massal 100+ akun) harus paham dan rotasi proxy.

### Captcha Solver Cost & Latency

Captcha solver provider (2Captcha, dll) punya:
- Latency rata-rata 15-60 detik per CAPTCHA → blok terlihat "stuck"; mitigasi: progress indicator di run log.
- Biaya $0.5-2 per 1000 solve. User responsibility manage balance.
- Failure rate ~5% → engine otomatis retry max 2x sebelum throw error.

## Open Decisions Documented

### Why pnpm vs npm/yarn

pnpm karena:
- Disk efficiency (hardlinks across workspaces).
- Strict node_modules — tidak boleh access dep yang tidak declared.
- Workspace support native.

### Why Vite vs Webpack

Vite untuk dev (HMR cepat), kompatibel dengan electron-vite plugin untuk Main + Renderer build.

### Why Zustand vs Redux

Zustand: API minimal, tidak butuh boilerplate, cocok untuk shared state yang dipanggil dari banyak komponen + IPC sync.

### Why C# helper bukan native C++ addon

C# + FlaUI:
- API ramah & contoh banyak.
- Build self-contained tidak butuh user install .NET.
- Memory safe by default.
- Trade-off: 30MB extra di installer, butuh stdio JSON-RPC bridge.

C++ N-API addon ditolak karena:
- UIA COM interop di C++ jauh lebih kompleks.
- Build per architecture (x64 cukup, tapi maintenance cost tinggi).
- Risk crash bawa Electron Main.

### Why Playwright vs Puppeteer

Playwright: lebih modern, multi-browser, CDP attach matang, network interception lebih powerful, support frame switching native.

### Why nut-js fork (`@nut-tree-fork/nut-js`)

Original `@nut-tree/nut-js` license berubah jadi commercial pada v3+; fork community maintain MIT license. Fork tetap aktif update.

## Summary: Mapping Requirement → Design Artifact

| Requirement | Design Section |
|-------------|----------------|
| Req 1 (Editor) | Renderer feature-components/workflow-editor + custom node renderer + handle component |
| Req 2-4 (Block catalogs) | Block Registry + executors di `engine/blocks/<context>/` |
| Req 5 (Recorder) | Recorder state machine + sub-system implementation notes |
| Req 6 (Element Library) | LocatorResolver + element_library table |
| Req 7 (Control Flow) | Engine routing algorithm + flow blocks |
| Req 8 (Data) | TemplateResolver + adapters (HTTP, IMAP, PDF, Excel, TOTP, Captcha, Sheets) + workflow_storage table |
| Req 9 (Accounts) | account_columns + accounts table + AccountService |
| Req 10 (Anti-Detect) | BitBrowser/AdsPower adapters + Loop Profiles block |
| Req 11 (Anti-Detection Helpers) | Desktop adapter human-like routines |
| Req 12 (Triggers) | Scheduler + Webhook server + global-shortcut + Browser Event subscriber |
| Req 13 (Notifications) | NotificationService |
| Req 14 (Engine) | ExecutionEngine + checkpoint + run/log tables |
| Req 15 (Storage) | Repositories + export/import + backup |
| Req 16 (Security) | Crypto module + secret-vault + auto-lock |
| Req 17 (UI/UX) | Renderer routes + settings tabs + onboarding |
| Req 18 (Reliability) | ProcessSupervisor + auto-updater + diagnostics |
| Req 19 (Performance) | Performance considerations section |
| Req 20 (Sub-Workflow) | Engine sub-workflow + workflows.io_schema_json |
| Req 21 (Workflow Mgmt) | folders + workflow_versions + tags + trash |
| Req 22 (Interactive Dialog) | dialog-host renderer feature + interactive blocks |
| Req 23 (Out of Scope) | n/a (negative scope) |


## Correctness Properties

Properti yang harus dipertahankan engine apapun perubahan implementasi di masa depan.

### Property 1: Determinism modulo eksternal

**Validates: Requirements 14.1, 14.2**

Workflow yang sama dengan input sama → output sama, kecuali blok yang explicit menggunakan randomness, datetime, atau sumber eksternal (HTTP, IMAP, image-on-screen). Engine tidak boleh menambah non-determinism (mis. urutan eksekusi paralel branch tidak boleh memengaruhi hasil non-paralel di luar parallel scope).

### Property 2: Variable scope isolation

**Validates: Requirements 14.2, 20.6**

Variabel yang di-set di sub-workflow / function-local TIDAK boleh leak ke parent kecuali via output schema yang explicit. Variabel di branch paralel TIDAK boleh saling memodifikasi tanpa lewat sync point (Wait Connections atau end of Parallel Branch).

### Property 3: Secret leak prevention

**Validates: Requirements 16.5, 16.7, 16.8**

Nilai secret tidak pernah muncul plaintext di run logs, workflow export JSON, error messages, crash reports, atau telemetry (tidak ada telemetry di MVP). Mask wajib via secret-tagged variable detection di TemplateResolver dan Logger.

### Property 4: Crash recovery soundness

**Validates: Requirements 7.7, 14.14, 18.4**

Kalau workflow crash di blok N, resume harus mulai dari blok N (atau blok N+1 jika checkpoint mark "completed"), bukan dari awal. State scope harus restored persis seperti sebelum crash.

### Property 5: Locator fallback monotonicity

**Validates: Requirements 2.18, 3.7, 6.4**

Strategi locator dicoba dalam urutan yang stabil (data-testid → id → CSS → XPath → text → image hash untuk web; AutomationId → Name+Type → XPath UIA → image hash untuk win). Engine tidak boleh skip strategi tanpa alasan eksplisit.

### Property 6: Output handle exclusivity

**Validates: Requirements 14.4**

Setiap eksekusi blok hanya mengaktifkan SATU output handle. Kalau executor mau memberi sinyal "ambigu", harus pakai blok composite (mis. If/Else explicit), bukan multi-handle aktif.

### Property 7: Goto cycle bounded

**Validates: Requirements 7.11**

`Goto Block` cycle tidak boleh tak-terhingga; engine memutus setelah `maxJumps` (default 1000) dengan error `GotoCycleExceeded`.

### Property 8: Sub-workflow recursion bounded

**Validates: Requirements 20.8**

Recursion sub-workflow tidak boleh tak-terhingga; engine memutus setelah `maxDepth` (default 10) dengan error `MaxRecursionExceeded`.

### Property 9: Concurrent run limit honored

**Validates: Requirements 12.11**

Tidak boleh ada lebih dari `maxConcurrentRuns` (default 3) workflow run aktif simultan. Schedule overflow harus antri FIFO atau drop dengan log warning, bukan crash.

### Property 10: Vault lock blocks secrets

**Validates: Requirements 16.4, 16.9**

Setiap akses secret saat vault locked harus throw `VaultLocked` error; engine TIDAK boleh fallback ke nilai default atau plain key.
