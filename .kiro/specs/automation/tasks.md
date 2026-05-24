# Implementation Plan

## Overview

Dokumen ini memecah implementasi Automation menjadi **9 fase incremental** yang bisa diverifikasi (testable + demoable) per fase. Setiap fase dibangun di atas fase sebelumnya — tidak boleh skip atau reorder kecuali diberi tanda `[Independent]`.

**Aturan eksekusi:**
1. Selesaikan task dalam satu fase sebelum lanjut ke fase berikutnya kecuali ditandai parallel-safe.
2. Tiap task mengacu ke Requirement (`Req N.M`) dan Design section sebagai sumber kebenaran.
3. Tiap task selesai HARUS punya: kode + test minimal + dokumentasi inline (JSDoc untuk fungsi public).
4. Definition of Done per task: build pass, lint pass, type-check pass, test relevan pass.
5. Setelah fase selesai, lakukan smoke test dari demo scenario fase tersebut.

**Effort estimate:** S = small (<4 jam), M = medium (4-12 jam), L = large (12-24 jam), XL = extra large (>24 jam, sebaiknya pecah lagi).

**Status legend:**
- `[ ]` belum dikerjakan
- `[~]` sedang dikerjakan
- `[x]` selesai
- `[!]` blocked / butuh keputusan

## Task Dependency Graph

Aliran dependensi antar phase. Phase berikutnya hanya boleh dimulai setelah phase sebelumnya selesai (kecuali task R1-R7 yang independent).

```json
{
  "waves": [
    {
      "wave": 0,
      "name": "Foundation & Scaffold",
      "tasks": ["0.1", "0.2", "0.3", "0.4", "0.5", "0.6", "0.7", "0.8"],
      "dependencies": []
    },
    {
      "wave": 1,
      "name": "Storage + Editor MVP",
      "tasks": ["1.1", "1.2", "1.3", "1.4", "1.5", "1.6", "1.7", "1.8", "1.9", "1.10", "1.11", "1.12", "1.13", "1.14", "1.15"],
      "dependencies": ["wave-0"]
    },
    {
      "wave": 2,
      "name": "Engine + Web Blocks",
      "tasks": ["2.1", "2.2", "2.3", "2.4", "2.5", "2.6", "2.7", "2.8", "2.9", "2.10", "2.11", "2.12", "2.13", "2.14", "2.15"],
      "dependencies": ["wave-1"]
    },
    {
      "wave": 3,
      "name": "Window Automation (UIA)",
      "tasks": ["3.1", "3.2", "3.3", "3.4", "3.5", "3.6", "3.7", "3.8", "3.9", "3.10"],
      "dependencies": ["wave-2"]
    },
    {
      "wave": 4,
      "name": "Desktop + Recorder Tri-Mode",
      "tasks": ["4.1", "4.2", "4.3", "4.4", "4.5", "4.6", "4.7", "4.8", "4.9", "4.10", "4.11", "4.12", "4.13", "4.14", "4.15", "4.16"],
      "dependencies": ["wave-3"]
    },
    {
      "wave": 5,
      "name": "Account + Anti-Detect",
      "tasks": ["5.1", "5.2", "5.3", "5.4", "5.5", "5.6", "5.7", "5.8", "5.9", "5.10", "5.11", "5.12", "5.13"],
      "dependencies": ["wave-4"]
    },
    {
      "wave": 6,
      "name": "Triggers + Notifications + Data",
      "tasks": ["6.1", "6.2", "6.3", "6.4", "6.5", "6.6", "6.7", "6.8", "6.9", "6.10", "6.11", "6.12", "6.13", "6.14", "6.15", "6.16", "6.17"],
      "dependencies": ["wave-2"]
    },
    {
      "wave": 7,
      "name": "Workflow Mgmt + Sub-Workflow",
      "tasks": ["7.1", "7.2", "7.3", "7.4", "7.5", "7.6", "7.7", "7.8", "7.9", "7.10", "7.11"],
      "dependencies": ["wave-1", "wave-2"]
    },
    {
      "wave": 8,
      "name": "Interactive + Onboarding + Polish",
      "tasks": ["8.1", "8.2", "8.3", "8.4", "8.5", "8.6", "8.7", "8.8", "8.9", "8.10", "8.11", "8.12"],
      "dependencies": ["wave-5", "wave-6", "wave-7"]
    },
    {
      "wave": 9,
      "name": "Build + Release",
      "tasks": ["9.1", "9.2", "9.3", "9.4", "9.5", "9.6", "9.7", "9.8", "9.9", "9.10", "9.11", "9.12"],
      "dependencies": ["wave-8"]
    },
    {
      "wave": "refinement",
      "name": "Independent Refinement",
      "tasks": ["R1", "R2", "R3", "R4", "R5", "R6", "R7"],
      "dependencies": ["wave-2"],
      "parallel": true
    }
  ],
  "criticalPath": ["wave-0", "wave-1", "wave-2", "wave-3", "wave-4", "wave-5", "wave-6", "wave-7", "wave-8", "wave-9"],
  "notes": [
    "Phase 6 dependencies on wave-2 (engine) means it can be started in parallel with phase 3-5 if team has bandwidth",
    "R1-R7 are refinement tasks that can be done by anyone with bandwidth, anytime after wave-2"
  ]
}
```

**Visualisasi text:**

```
Phase 0 (Foundation)
    ↓
Phase 1 (Storage + Editor MVP)
    ↓
Phase 2 (Engine + Web Blocks) ─────────┐
    ↓                                   ↓
Phase 3 (Window Automation / UIA)   Phase 6 (Triggers + Notif + Data)
    ↓                                   ↓
Phase 4 (Desktop + Recorder)            │
    ↓                                   │
Phase 5 (Anti-Detect + Account) ────────┤
                                        ↓
                                Phase 7 (Workflow Mgmt + Sub-Workflow)
                                        ↓
                                Phase 8 (Interactive + Onboarding + Polish)
                                        ↓
                                Phase 9 (Build + Release)

R1-R7 (Refinement, parallel di phase apa pun setelah Phase 2)
```

**Key dependency notes:**

- Phase 2 unlock Phase 3 (engine harus stabil dulu sebelum tambah konteks UIA).
- Phase 3 + Phase 4 sebagian bisa dikerjakan paralel oleh tim 2 orang (UIA helper independent dari Recorder UI).
- Phase 5 butuh Phase 4 selesai (Loop Profiles butuh memory guard dari Phase 4).
- Phase 6 butuh Phase 2 (HTTP, Triggers butuh engine).
- Phase 7 butuh Phase 1 (workflow versioning) + Phase 2 (engine sub-workflow).
- Phase 8 butuh semua phase sebelumnya (interactive dialog + onboarding test integrasi).
- Phase 9 wajib paling akhir (release prep butuh full build).

## Tasks

- [x] 0. **Phase 0: Foundation & Project Scaffold**

  Tujuan: Project workspace siap, bisa `pnpm dev` untuk window kosong + IPC ping/pong working. Tidak ada fitur user-facing.

  Demo scenario: launch app, lihat empty window dengan tombol "Ping Main" yang return "pong" dari Main process.

  - [x] 0.1 Setup pnpm monorepo workspace structure [S]
    - Init `pnpm-workspace.yaml` dengan `apps/*` dan `packages/*` glob.
    - Buat folder `apps/main`, `apps/renderer`, `apps/preload`, `packages/shared-types`, `packages/block-schemas`, `helpers/uia-helper`.
    - Root `package.json` dengan scripts: `dev`, `build`, `test`, `lint`, `typecheck`.
    - `tsconfig.base.json` shared config + path mapping antar workspace.
    - `.gitignore`, `.editorconfig`, `.prettierrc`, `.eslintrc.cjs` (flat config v9).
    - _Requirements: foundation_
    - _Design: File Structure (Monorepo)_

  - [x] 0.2 Setup Electron + Vite build pipeline [M]
    - Install electron, electron-builder, electron-vite (atau vite + electron-vite plugin).
    - `apps/main/src/index.ts` — minimal Electron Main: createWindow, app.whenReady, lifecycle handlers.
    - `apps/preload/src/index.ts` — minimal contextBridge expose `ipc` placeholder.
    - `apps/renderer/index.html` + `src/main.tsx` — React 18 root render.
    - `vite.config.ts` per app dengan plugin react.
    - Hot reload working: edit Renderer file → auto-reload window.
    - _Requirements: Req 17 (UI foundation), Req 19.1 (cold start <3s)_
    - _Design: Tech Stack Final, File Structure_

  - [x] 0.3 Implement type-safe IPC bridge skeleton [M]
    - `packages/shared-types/src/ipc-contract.ts` — minimal interface dengan 1 channel `system.ping` (req: empty, res: { pong: true; version: string }).
    - `apps/preload/src/index.ts` — generate window.ipc proxy dengan type generics.
    - `apps/main/src/ipc/router.ts` — IPC handler registration dengan Zod input/output validation.
    - `apps/renderer/src/ipc/client.ts` — typed wrapper memanggil window.ipc.
    - Demo button di Renderer panggil `ipc.system.ping()` → tampilkan response.
    - _Requirements: foundation_
    - _Design: IPC Contract section_

  - [x] 0.4 Setup Tailwind + shadcn/ui base components [S]
    - `apps/renderer/tailwind.config.ts` dengan content paths.
    - Init shadcn/ui via copy-paste pattern (`components/ui/`).
    - Setup theme variables (light/dark) di global CSS.
    - Minimal layout: sidebar placeholder + main content area.
    - _Requirements: Req 17.1, 17.4_
    - _Design: Renderer component diagram_

  - [x] 0.5 Setup Zustand + React Query stores [S]
    - Install zustand, @tanstack/react-query.
    - `apps/renderer/src/stores/session-store.ts` — minimal session state (vault locked/unlocked placeholder).
    - QueryClient provider di app root.
    - Devtools enabled di dev mode only.
    - _Requirements: foundation_
    - _Design: Renderer state layer_

  - [x] 0.6 Setup logging infrastructure (Main + Renderer) [S]
    - Install winston + winston-daily-rotate-file di Main.
    - Logger module di `apps/main/src/infra/logger.ts` dengan rotation 30 hari / 100MB.
    - Log file di `<userData>/automation/logs/`.
    - Renderer console wrapper yang forward error ke Main via IPC `system.log`.
    - _Requirements: Req 18.3_
    - _Design: Infrastructure Layer 5_

  - [x] 0.7 Setup test runner & CI scaffold [M]
    - Install vitest, @testing-library/react, fast-check, playwright (E2E).
    - `vitest.config.ts` per package + root config untuk run all.
    - 1 sample unit test passing per app/package (sanity).
    - `.github/workflows/ci.yml` dengan job: install → typecheck → lint → test → build matrix Windows.
    - Husky + lint-staged: pre-commit lint + format.
    - _Requirements: foundation_
    - _Design: Testing Strategy_

  - [x] 0.8 Smoke test Phase 0 [S]
    - Launch dev mode: `pnpm dev` → window muncul.
    - Click "Ping Main" → success.
    - Run `pnpm test` → semua pass.
    - Run `pnpm build` → produce installer (basic).
    - Bukti: screenshot + log output.
    - _Requirements: Phase 0 verification_


- [ ] 1. **Phase 1: Storage Layer & Workflow Editor MVP**

  Tujuan: User bisa create workflow, drag node ke canvas, save/load. Belum ada eksekusi. Database schema lengkap, repositories siap.

  Demo scenario: buat workflow baru, drag 3 node placeholder, hubungkan, save, refresh app, workflow tetap ada.

  - [ ] 1.1 Implement SQLite database connection + migration runner [M]
    - `apps/main/src/infra/db/connection.ts` — singleton better-sqlite3 dengan WAL mode + cache size 20MB.
    - `apps/main/src/infra/db/migrator.ts` — `Migrator` class yang baca PRAGMA user_version, jalankan migration `.sql` files berurutan.
    - Folder `migrations/` dengan numbering `001_*.sql`.
    - Auto-run migration di app boot.
    - Unit test: migrator handle empty DB → applied → re-run idempotent.
    - _Requirements: Req 15.1_
    - _Design: Schema Migration_

  - [ ] 1.2 Write initial migration `001_initial.sql` [M]
    - Semua 14 tabel sesuai design: workflows, workflow_versions, folders, runs, run_logs, schedules, hotkeys, webhook_endpoints, account_columns, accounts, element_library, workflow_storage, secrets, security, recordings, settings, backup_history.
    - Index sesuai design.
    - Seed data: account_columns default (id, name, email, wallet_address, dst).
    - Verify: spawn fresh DB → schema lengkap.
    - _Requirements: Req 9.2, Req 15.1, Req 15.2_
    - _Design: SQLite Schema_

  - [ ] 1.3 Implement repository pattern for workflows [M]
    - `apps/main/src/infra/db/repositories/workflow-repo.ts` — methods: list, get, create, update, softDelete, restore, duplicate.
    - Type-safe row mapping dengan helper.
    - Transaksi wrapper untuk multi-statement op.
    - Unit test: CRUD lengkap dengan in-memory DB.
    - _Requirements: Req 1, Req 15_
    - _Design: Repository pattern_

  - [ ] 1.4 Implement WorkflowService (Layer 2) [M]
    - `apps/main/src/services/workflow-service.ts` — wrap repo dengan business logic: validate graph_json schema (Zod), generate version snapshot saat save, handle conflict resolution di import.
    - Service punya metode: list, get, save, import, export.
    - Unit test: save → version snapshot dibuat; conflict rename suffix.
    - _Requirements: Req 1.10, Req 15.3, Req 15.4, Req 21.3_
    - _Design: Service Layer_

  - [ ] 1.5 Wire workflow IPC handlers [S]
    - `apps/main/src/ipc/handlers/workflow.ts` — register channels: workflow.list, get, create, save, delete, restore, duplicate, export, import, versions.list, versions.restore.
    - Validasi req schema dengan Zod sebelum panggil Service.
    - Update `IpcContract` di shared-types.
    - Renderer client `ipc.workflow.*` typed.
    - _Requirements: Req 1, Req 15, Req 21_
    - _Design: IPC Contract_

  - [ ] 1.6 Build base React Flow canvas [L]
    - `apps/renderer/src/features/workflow-editor/canvas.tsx` — React Flow provider + viewport.
    - Custom node renderer base component dengan support: title, icon, params summary, breakpoint indicator, status badge (idle/running/success/error), output handles.
    - Custom edge renderer dengan color coding sesuai handle type.
    - Pan/zoom controls + minimap + fit-to-view button.
    - Performance: `onlyRenderVisibleElements: true` + memo node component.
    - _Requirements: Req 1.1, 1.2, 1.6, 1.8, 1.11_
    - _Design: Renderer feature-components/workflow-editor_

  - [ ] 1.7 Implement output handle UI dengan progressive visibility [M]
    - Custom React Flow handle component dengan color per type.
    - Handle `success` selalu visible, `error` muncul saat hover/click/connected.
    - Handle khusus blok (true/false/iterate/done/case/branch/try/catch/button) selalu visible.
    - Tooltip hover: text dari schema metadata.
    - Toggle "Show all handles" di toolbar.
    - Visual indikator "fallback to On Error" untuk dangling error handle.
    - _Requirements: Req 1.11, 1.12, 1.13, 1.16, 1.17, 14.4_
    - _Design: Per-Block Output Handles, Editor canvas_

  - [ ] 1.8 Build block palette (sidebar kiri) [M]
    - `apps/renderer/src/features/workflow-editor/block-palette.tsx`.
    - Kategori grouping (Web, Window, Desktop, Control, Data, Trigger, Notification, Integration, Interactive).
    - Search bar dengan fuzzy match (Fuse.js, web worker untuk perf >100 blok).
    - Drag block ke canvas → membuat node baru di drop position.
    - Untuk Phase 1, register **placeholder block schemas** (5-10 blok representatif): web.click-element, web.type-text, control.if, data.set-variable, control.delay-fixed.
    - _Requirements: Req 1.2, 1.7_
    - _Design: Block Palette, Block Registry_

  - [ ] 1.9 Build property panel (sidebar kanan) [L]
    - `apps/renderer/src/features/workflow-editor/property-panel.tsx`.
    - Tabs: General, Advanced, On Error.
    - Form generator otomatis dari Zod schema (pakai react-hook-form + Zod resolver).
    - Field types: text, number, boolean, select, multiline, code (Monaco mini), template (dengan autocomplete `{{var}}`).
    - Real-time sync ke node graph (debounce 200ms).
    - Indikator "unsaved changes" di workflow header.
    - _Requirements: Req 1.9, 1.10, 1.15_
    - _Design: Components and Interfaces — Block Schema_

  - [ ] 1.10 Implement workflow store (Zustand) + auto-save [M]
    - `apps/renderer/src/stores/workflow-store.ts` — state: nodes, edges, viewport, dirty flag, undo stack, redo stack.
    - Actions: addNode, updateNode, deleteNode, addEdge, deleteEdge, undo, redo, saveNow.
    - Auto-save debounce 60s saat dirty (Req 21.8).
    - Undo/redo dengan minimal 50 langkah (Req 1.5).
    - Sync ke Main via IPC saat save.
    - Unit test: undo/redo correctness.
    - _Requirements: Req 1.4, 1.5, 1.10, 21.8_
    - _Design: Renderer state layer_

  - [ ] 1.11 Build workflows list page [M]
    - `apps/renderer/src/routes/workflows/list.tsx` — grid card.
    - Card: nama, deskripsi, last run status, next scheduled run, tag chips.
    - Tombol Run / Edit / Duplicate / Delete per card.
    - Empty state.
    - Tombol "New Workflow" → buka editor route.
    - _Requirements: Req 17.2, Req 21.6_
    - _Design: Renderer routes_

  - [ ] 1.12 Build workflow editor route + toolbar [M]
    - `/editor/:id` route dengan canvas + palette + property panel.
    - Toolbar: Save, Run (placeholder disabled), Step Debug (placeholder), Record (placeholder), Undo/Redo, Zoom controls, Show all handles toggle, unsaved indicator.
    - Keyboard shortcuts: Ctrl+S save, Ctrl+Z undo, Ctrl+Shift+Z redo, Del delete selected.
    - _Requirements: Req 1.4, 1.5, 17.9_
    - _Design: Editor toolbar_

  - [ ] 1.13 Workflow versioning + history panel [M]
    - Di workflow-service: setiap save buat version snapshot ke workflow_versions.
    - Retention policy: max 30 versi user + 5 autosave.
    - History panel UI di editor (slide-out): list versi, preview canvas read-only, diff summary, restore button.
    - _Requirements: Req 21.3_
    - _Design: workflow_versions table_

  - [ ] 1.14 Implement export/import workflow JSON [M]
    - Export ke `.automa.json` via menu File → Export Workflow (dialog save).
    - Import dengan Zod schema validation + conflict resolution dialog.
    - Strip secret references → placeholder `<SECRET:name>`.
    - Unit test: round-trip export → import → match.
    - _Requirements: Req 15.3, Req 15.4, Req 16.7, Req 20.9, Req 20.10_
    - _Design: Workflow Export Format_

  - [ ] 1.15 Smoke test Phase 1 [S]
    - Buat workflow baru → drag 3 placeholder nodes → connect → save → close app → reopen → workflow muncul utuh.
    - Versi history: ubah → save → revert ke versi pertama → state restored.
    - Export → import dengan rename → 2 workflow.
    - _Requirements: Phase 1 verification_


- [ ] 2. **Phase 2: Execution Engine + Web Block Catalog**

  Tujuan: workflow bisa dijalankan dengan blok web Playwright. Run logs tertulis. Per-block output handle routing working. Template engine working.

  Demo scenario: workflow yang buka Google → ketik query → klik search → screenshot → save ke disk. Klik Run, lihat eksekusi step-by-step di canvas.

  - [ ] 2.1 Implement Block Registry [M]
    - `apps/main/src/engine/block-registry.ts` — class dengan register, getSchema, getExecutor, search.
    - `BlockSchema` interface dari design + `BlockExecutor` interface.
    - Schema validation: ensure unique type, required fields.
    - Test: register → retrieve → search.
    - _Requirements: foundation for Req 2-13_
    - _Design: Block Registry section_

  - [ ] 2.2 Implement Variable Scope + Template Resolver [L]
    - `apps/main/src/engine/variable-scope.ts` — push/pop scope stack, resolve dengan chain (local → loop → workflow → global → storage → metadata).
    - `apps/main/src/engine/template-resolver.ts` — tokenize `{{...}}`, parse expression, apply filters, generators.
    - Filter library: uppercase, lowercase, trim, length, substring, replace, default, format (date), round, stringify, parse.
    - Generators: random.number, random.uuid, random.string, date.now, date.today.
    - Strict mode: throw kalau ref tidak ada (workflow-level setting).
    - Comprehensive unit tests + property-based test.
    - _Requirements: Req 8.20, Req 14.3, Req 14.5_
    - _Design: TemplateResolver_

  - [ ] 2.3 Implement Locator Resolver (web only di Phase 2) [M]
    - `apps/main/src/engine/locator-resolver.ts` — try strategies in order (data-testid → id → CSS → XPath → text).
    - Update element_library `last_verified_at` saat success, increment `stale_count` saat fail, mark stale di N=3.
    - Shadow DOM piercing handling (`>>>` syntax → Playwright `>>` selector).
    - _Requirements: Req 6.4, Req 6.5, Req 6.6_
    - _Design: Locator Resolver_

  - [ ] 2.4 Implement Playwright Manager sub-process [L]
    - `apps/main/src/adapters/playwright-adapter.ts` — wrapper untuk spawn Node sub-process.
    - Sub-process script: stdio JSON-RPC server yang handle method context.create, page.create, page.goto, click, type, evaluate, screenshot, waitForElement.
    - Health ping setiap 30s.
    - Auto-restart oleh ProcessSupervisor (lihat 2.5) max 3x.
    - Error handling: WebContextMissing, ElementNotFound, TimeoutError.
    - Unit test (dengan mocked sub-process) + integration test (real Playwright).
    - _Requirements: Req 2_
    - _Design: Playwright Manager sub-process_

  - [ ] 2.5 Implement ProcessSupervisor [M]
    - `apps/main/src/infra/process-supervisor.ts` — manage child process lifecycle.
    - Per managed process: spawn, kill, restart with backoff (1s, 2s, 4s), max 3 attempts.
    - Health check loop per process (configurable interval).
    - Event emit `processUnavailable` ke Renderer setelah max attempts.
    - Pre-warm strategy (Req sub-process pre-warm): on app ready + 2s delay, optional via setting.
    - _Requirements: Req 18.5_
    - _Design: ProcessSupervisor, Sub-Process Pre-Warm Strategy_

  - [ ] 2.6 Implement ExecutionEngine core (sequential first) [XL]
    - `apps/main/src/engine/execution-engine.ts` — orchestrator.
    - Topological execution dengan output handle routing.
    - Per-block flow: resolve template → validate Zod → check Run When → execute → log → checkpoint → enqueue next based on output handle.
    - Variable scope management push/pop.
    - Error handling: catch throw, apply onError config, route ke error handle.
    - Run state checkpoint setiap blok ke runs.checkpoint_json.
    - Stop run handler: graceful abort.
    - Unit test exhaustive: all routing scenarios from Property 6.
    - _Requirements: Req 14.1-14.13, Req 7_
    - _Design: ExecutionEngine, Output Handle Routing_

  - [ ] 2.7 Implement RunService + run IPC handlers [M]
    - `apps/main/src/services/run-service.ts` — start, stop, pause, resume, list, get, replay.
    - Persist runs + run_logs ke DB.
    - Concurrency limit enforce (max 3 default, FIFO queue overflow).
    - IPC handlers + events `run.progress`, `run.completed`, `run.log`.
    - _Requirements: Req 12.11, Req 14.4 (logs), Req 14.13_
    - _Design: RunService, IPC events_

  - [ ] 2.8 Implement first 15 web blocks [XL]
    - Blok yang akan dibangun di phase ini (subset penting):
      - `web.new-tab`, `web.close-tab`, `web.go-to-url`, `web.reload`, `web.get-active-tab`
      - `web.click-element`, `web.type-text`, `web.press-key`
      - `web.wait-element-visible`, `web.wait-network-idle`, `web.wait-timer`
      - `web.get-text`, `web.get-attribute`
      - `web.take-screenshot`
      - `web.execute-javascript`
    - Setiap blok: schema (Zod), executor, unit test, register di BlockRegistry.
    - Output handle yang sesuai schema.
    - Human-like option pada click, type, hover.
    - _Requirements: Req 2.1-2.6, Req 11.1, 11.5_
    - _Design: blocks/web/ structure_

  - [ ] 2.9 Implement first control flow blocks [M]
    - `control.if`, `control.delay-fixed`, `control.delay-random`, `control.repeat-task`, `control.stop-workflow`, `control.try-catch` (basic).
    - Output handle khusus: If→true/false, TryCatch→try/catch.
    - Test: branch routing correctness.
    - _Requirements: Req 7.1, 7.3, 7.4, 7.9, 7.10_
    - _Design: Control Flow blocks_

  - [ ] 2.10 Implement first data blocks [M]
    - `data.set-variable`, `data.get-variable`, `data.increment`, `data.math-operation`.
    - `data.log-message` untuk debug.
    - Test: variable scope behavior.
    - _Requirements: Req 8.1, Req 8.18_
    - _Design: TemplateResolver, blocks/data/_

  - [ ] 2.11 Implement Trigger Manual Run + workflow run lifecycle [M]
    - `trigger.manual-run` — dummy block sebagai entry point.
    - UI button "Run" di toolbar editor → panggil `ipc.run.start`.
    - Run lifecycle: start → progress events update Zustand → canvas highlight current node → completed → log entry.
    - _Requirements: Req 12.1, Req 14.12_
    - _Design: Engine flow_

  - [ ] 2.12 Build Run Logs page [M]
    - `/logs` route dengan timeline + filter.
    - Filter: workflow, status, date range, search keyword.
    - Expand per run → detail step-by-step.
    - Action: replay, open in editor (highlight active block).
    - Download screenshot link kalau ada.
    - _Requirements: Req 14.7, Req 14.8_
    - _Design: Renderer routes/logs_

  - [ ] 2.13 Implement Auto-Screenshot on Error [S]
    - Engine listener: blok web/win throw → capture screenshot via PlaywrightManager → save ke `userData/automation/screenshots/<runId>/<blockId>-error.png` → record path di run_logs.
    - Default: on untuk web/win/desktop, off untuk data/control.
    - Workflow setting override + per-block override.
    - _Requirements: Req 14.7_
    - _Design: Auto-Screenshot section_

  - [ ] 2.14 Build Step-by-Step Debug Mode [L]
    - UI: tombol Step Debug di toolbar.
    - Set/clear breakpoint per node (right-click menu atau dot di handle).
    - Engine pause di breakpoint, emit event `run.paused` dengan variable state snapshot.
    - Variable inspector panel di Renderer saat paused.
    - Step over / step into commands via IPC.
    - _Requirements: Req 14.9, Req 14.10_
    - _Design: Engine debug mode_

  - [ ] 2.15 Smoke test Phase 2 [S]
    - Demo scenario: build workflow Google search → run → all blocks success → screenshot file ada di disk → run log lengkap.
    - Test error path: ubah selector jadi tidak ada → run → error handle activated → log error + screenshot.
    - Test variable: Set Variable → If based on var → branching benar.
    - _Requirements: Phase 2 verification_


- [ ] 3. **Phase 3: Window Automation (UIA Helper)**

  Tujuan: workflow bisa otomasi aplikasi native Windows (Notepad, Discord, Telegram desktop) via UIA tree.

  Demo scenario: workflow buka Notepad → ketik "hello world" → save file → close. Klik Run, semua aksi via UIA.

  - [ ] 3.1 Setup C# .NET 8 project untuk UIA Helper [M]
    - `helpers/uia-helper/UIAHelper.csproj` dengan .NET 8 + FlaUI.UIA3 reference.
    - Build self-contained `dotnet publish -c Release -r win-x64 --self-contained -p:PublishSingleFile=true` → `uia-helper.exe`.
    - `publish.sh` script + GitHub Actions integration.
    - Verify exe size <40MB.
    - _Requirements: Req 3.4_
    - _Design: UIA Helper detail_

  - [ ] 3.2 Implement JSON-RPC stdio server di C# [L]
    - `Program.cs` — main loop baca stdin line-by-line, parse JSON-RPC 2.0 request, dispatch ke method handler, write response ke stdout.
    - `Rpc/JsonRpcServer.cs` — registry of methods + dispatcher.
    - System.ping untuk health check.
    - Push notification (id-less) untuk events.
    - Unit test (xUnit) untuk RPC dispatch.
    - _Requirements: Req 3.4_
    - _Design: UIA Helper protocol_

  - [ ] 3.3 Implement window methods (find, focus, move, resize, state) [M]
    - `Rpc/Methods/WindowMethods.cs` — 10 method sesuai design.
    - Pakai FlaUI Application/Window classes.
    - Title strategies: exact, contains, regex (System.Text.RegularExpressions), processName, className.
    - Active window via FlaUI.Core.UIA3.UIA3Automation.GetFocusedElement.
    - Test: cek dengan Notepad, Calculator window real.
    - _Requirements: Req 3.1, 3.2_
    - _Design: UIA Helper window methods_

  - [ ] 3.4 Implement element methods (find, click, type, getText, etc) [L]
    - `Rpc/Methods/ElementMethods.cs` — 15 method.
    - Multi-strategy locator dengan fallback chain.
    - Element handle caching (TTL 30s) untuk performa.
    - Wait dengan polling 100ms.
    - Test pada Notepad textarea, Calculator buttons.
    - _Requirements: Req 3.3, Req 3.7_
    - _Design: UIA Helper element methods_

  - [ ] 3.5 Implement element picker untuk Win context [L]
    - `Picker/ElementPicker.cs` — overlay window transparan layered + always-on-top.
    - Cursor tracking 60Hz via SetWinEventHook.
    - `AutomationElement.FromPoint` query → highlight rectangle (DirectX layered).
    - Click capture → generate locators (AutomationId → Name+ControlType → XPath UIA) → emit notification.
    - ESC untuk cancel.
    - Test: launch picker → klik tombol Calculator → locator captured.
    - _Requirements: Req 3.6_
    - _Design: Element Picker Implementation - Win_

  - [ ] 3.6 Implement UIABridge adapter di Node Main [M]
    - `apps/main/src/adapters/uia-bridge.ts` — spawn helper, kirim JSON-RPC, handle response, parse notifications.
    - Auto-restart via ProcessSupervisor.
    - Lazy spawn: pertama kali method UIA dipakai (atau pre-warm dari setting).
    - Idle keep-alive (helper tidak di-shutdown selama app hidup).
    - Health ping setiap 30s.
    - _Requirements: Req 3.4, 3.5_
    - _Design: UIA Helper integration_

  - [ ] 3.7 Implement window blocks (12 blok) [M]
    - `win.get-specified-window`, `win.focus-window`, `win.move-window`, `win.resize-window`, `win.minimize-window`, `win.maximize-window`, `win.restore-window`, `win.close-window`, `win.get-window-state`, `win.get-window-position`, `win.wait-for-window`.
    - Dropdown auto-suggest "Window title" → call uia-bridge.window.list.
    - Test integration dengan UIABridge mock + real Notepad.
    - _Requirements: Req 3.1, 3.2, 3.8_
    - _Design: blocks/win/_

  - [ ] 3.8 Implement element interaction blocks (14 blok) [M]
    - `win.click-element`, `win.double-click`, `win.right-click`, `win.type-text`, `win.send-keys`, `win.get-text`, `win.set-value`, `win.toggle-element`, `win.expand-element`, `win.collapse-element`, `win.select-item-from-list`, `win.drag-and-drop-element`, `win.wait-element`.
    - Send Keys parser: `{Ctrl}{Shift}t` → modifier sequence.
    - Test dengan FlaUI sample apps.
    - _Requirements: Req 3.3_
    - _Design: blocks/win/_

  - [ ] 3.9 Implement element picker integration di Renderer [M]
    - Property panel: blok win punya field "Target" dengan tombol "Select Element".
    - Tombol klik → IPC `picker.start` → Main panggil uia-bridge.picker.start → C# helper aktif overlay.
    - User klik element → push notification ke Main → Main forward ke Renderer.
    - Renderer save ke Element Library + auto-fill blok param.
    - _Requirements: Req 3.6, Req 6.1_
    - _Design: Element Picker, IPC picker.start_

  - [ ] 3.10 Smoke test Phase 3 [S]
    - Demo: workflow buka Notepad (`win.run-application` placeholder atau manual buka) → `win.get-window` → `win.type-text "Hello"` → success.
    - Test picker: klik picker → highlight tombol Calculator → save → run → tombol diklik.
    - Test crash recovery: kill uia-helper.exe mid-run → engine auto-restart → blok retry → success.
    - _Requirements: Phase 3 verification_


- [ ] 4. **Phase 4: Desktop Blocks & Tri-Mode Recorder**

  Tujuan: blok mouse/keyboard global, image matching, OCR siap. Recorder bisa rekam aksi user dan generate workflow.

  Demo scenario: klik Record, buka browser, klik beberapa link, ketik text, stop. Review modal muncul, commit ke workflow. Run hasil rekam → replay sukses.

  - [ ] 4.1 Implement Desktop Adapter (mouse, keyboard, screen) [L]
    - `apps/main/src/adapters/desktop-adapter.ts` — wrap nut-js untuk mouse/keyboard, sharp + opencv untuk image, dan Electron screen API untuk display info.
    - Mouse: clickAtCoord, move (linear + Bezier), drag, scroll, get position.
    - Human-like Bezier: kurva dengan control points + overshoot 5-10% + kecepatan acak.
    - Keyboard: send keys, type text (dengan delay), key down/up.
    - Screenshot: full screen, region, window.
    - _Requirements: Req 4.1, 4.2, 4.6, Req 11.1_
    - _Design: Desktop adapter_

  - [ ] 4.2 Implement image matching adapter (OpenCV) [L]
    - `findOnScreen(templateBuffer, region?, confidence?)` → koordinat match atau null.
    - Pakai opencv4nodejs `matchTemplate` dengan TM_CCOEFF_NORMED.
    - Multi-monitor: iterate displays kalau searchAllDisplays + tidak ditemukan di primary.
    - Pixel color: `getPixel(x, y, displayId)`.
    - Wait pixel color change.
    - Performance: image template di-cache di memory dengan LRU 50 entries.
    - _Requirements: Req 4.3, 4.5, 4.7, 4.13_
    - _Design: Performance image matching_

  - [ ] 4.3 Implement OCR adapter (Tesseract) [M]
    - `apps/main/src/adapters/ocr-adapter.ts` — wrap tesseract.js.
    - Worker pool: 1 worker per language, lazy spawn, idle terminate setelah 60s.
    - Methods: readTextFromRegion, findTextOnScreen (dengan koordinat).
    - Trained data download lazy ke `userData/automation/tessdata/` saat language pertama dipakai.
    - _Requirements: Req 4.4_
    - _Design: OCR adapter_

  - [ ] 4.4 Implement display / monitor blocks [S]
    - `desktop.get-screen-resolution`, `desktop.get-all-displays`, `desktop.get-display-at-point`.
    - Pakai Electron `screen` API.
    - Test: multi-monitor setup → return array benar.
    - _Requirements: Req 4.8_
    - _Design: Display blocks_

  - [ ] 4.5 Implement process/application control blocks [M]
    - `desktop.run-application`, `desktop.terminate-application`, `desktop.get-process-list`, `desktop.wait-for-process`.
    - Pakai `child_process.spawn` + `taskkill` (Windows) atau native Win32 API via FFI/koffi.
    - Wildcard matching (`chrome*` → match all process starting with chrome).
    - Test: spawn Notepad → kill via name → process list confirm gone.
    - _Requirements: Req 4.7 (process control)_
    - _Design: blocks/desktop/process_

  - [ ] 4.6 Implement remaining desktop blocks [M]
    - 28 blok total dari Req 4.
    - Mouse: 8 blok. Keyboard: 4 blok. Image: 4 blok. OCR: 2 blok. Pixel: 2 blok. Capture: 1 blok. Process: 4 blok. Display: 3 blok.
    - Test 5+ skenario representatif.
    - _Requirements: Req 4_
    - _Design: blocks/desktop/_

  - [ ] 4.7 Implement uiohook-napi setup + global hotkey registration [M]
    - `apps/main/src/infra/global-shortcut.ts` — wrap uiohook-napi.
    - Register/unregister hotkey dengan modifier combo (Ctrl+Alt+R, dst).
    - Conflict detection: kalau sudah terdaftar → throw + suggest user ganti.
    - Test: register hotkey → press → callback fire.
    - _Requirements: Req 5.12, Req 12.6_
    - _Design: global-shortcut infrastructure_

  - [ ] 4.8 Implement Active Window Monitor [M]
    - `apps/main/src/recorder/active-window-monitor.ts` — pakai active-win library.
    - Poll 200ms, emit event saat window berubah.
    - Detect Chromium-based via process path whitelist.
    - Cek UIA tree availability via uia-bridge `system.checkWindowSupportsUIA`.
    - _Requirements: Req 5.2-5.4_
    - _Design: ActiveWindowMonitor_

  - [ ] 4.9 Implement Recorder Orchestrator (state machine) [L]
    - `apps/main/src/recorder/recorder-orchestrator.ts` — state machine dari design.
    - Start/Stop/Pause API.
    - Mode auto-detect via ActiveWindowMonitor.
    - Manual override mode dari UI.
    - Capture buffer per mode.
    - Emit events: `recorder.step`, `recorder.modeChanged` ke Renderer.
    - _Requirements: Req 5.1-5.5, Req 5.12_
    - _Design: Recorder State Machine_

  - [ ] 4.10 Implement Web Recorder (CDP injection) [L]
    - `apps/main/src/recorder/web-recorder.ts` — gunakan PlaywrightAdapter CDP.
    - Inject script via `Page.addScriptToEvaluateOnNewDocument` + `Runtime.evaluate` (current page).
    - Setup `Runtime.addBinding('__automation_emit__')`.
    - Listener script: capture click, input (debounce 500ms), navigate, scroll, change.
    - Generate locators dengan scoring algorithm.
    - Emit step ke orchestrator.
    - _Requirements: Req 5.2, 5.6, 5.7_
    - _Design: Web Recorder, Locator scoring_

  - [ ] 4.11 Implement Win Recorder (UIA event subscription) [L]
    - `apps/main/src/recorder/win-recorder.ts` — gunakan UIABridge.
    - Subscribe ke UIA event: invoke (click), focus changed, value changed.
    - Generate locators dengan AutomationId/Name strategi.
    - Emit step ke orchestrator.
    - _Requirements: Req 5.3, 5.8_
    - _Design: Win Recorder via UIA helper_

  - [ ] 4.12 Implement Macro Recorder (uiohook) [M]
    - `apps/main/src/recorder/macro-recorder.ts` — pakai uiohook-napi.
    - Capture mouse click, keyboard, scroll, drag.
    - Untuk klik: snapshot screenshot 80x80 di sekitar koordinat (untuk image fallback replay).
    - Coordinate system normalized ke display.
    - _Requirements: Req 5.4, 5.9_
    - _Design: Macro Recorder_

  - [ ] 4.13 Build floating recorder control bar [M]
    - Window terpisah always-on-top, frameless, dragable.
    - Tombol: start/pause/stop, indicator mode aktif (badge color), step counter, preview last action text, mode switcher (Auto/Web/Win/Macro).
    - Hotkey global Ctrl+Alt+R untuk start/stop.
    - _Requirements: Req 5.1, 5.5, 5.12_
    - _Design: Recorder Control Bar_

  - [ ] 4.14 Build post-record review modal [L]
    - Modal di main window setelah stop recording.
    - List step terurut (drag handle untuk reorder).
    - Edit param per step (input text, key, etc).
    - Delete step, merge 2 step adjacent.
    - Preview generated nodes.
    - Commit button: append ke canvas dari selected node atau dari trigger.
    - _Requirements: Req 5.10, 5.11_
    - _Design: Recorder review modal_

  - [ ] 4.15 Implement raw recording persistence [S]
    - Save raw events ke `recordings/<id>.json`.
    - DB row di recordings table.
    - User bisa "Regenerate workflow from recording" — re-run post-processor dengan opsi berbeda.
    - _Requirements: Req 15.7_
    - _Design: Recordings filesystem layout_

  - [ ] 4.16 Smoke test Phase 4 [S]
    - Web recording: buka Chrome → klik Record → buka google.com → ketik query → klik search → stop → review → commit → run → replay sukses.
    - Win recording: buka Notepad → klik Record → ketik di textarea → click Save → stop → review → run → replay sukses.
    - Macro recording: app non-UIA (mis. game atau Photoshop) → record klik beberapa koordinat → stop → run → klik di koordinat sama (atau image match kalau geser).
    - Auto-switch: record dimulai di Chrome → switch ke Notepad → mode flip otomatis dari Web ke Win.
    - _Requirements: Phase 4 verification_


- [ ] 5. **Phase 5: Account Management & Anti-Detect Browser Integration**

  Tujuan: Account Table lengkap dengan kolom encrypted, Loop Accounts berfungsi. BitBrowser & AdsPower integration first-class. Loop Profiles working.

  Demo scenario: import 5 akun BitBrowser dari CSV → workflow Loop Accounts → tiap iterasi open profile → login → close → status update. Run, lihat 5 profile dibuka berurutan.

  - [ ] 5.1 Implement Crypto module (Argon2id + AES-256-GCM) [L]
    - `apps/main/src/infra/crypto/kdf.ts` — wrap @node-rs/argon2 dengan params dari design (memCost 65536, timeCost 3, parallelism 4).
    - `apps/main/src/infra/crypto/aes-gcm.ts` — encrypt/decrypt blob dengan nonce 12B + authTag 16B.
    - `apps/main/src/infra/crypto/secret-vault.ts` — high-level: setSecret, getSecret, deleteSecret yang manage masterKey state in-memory.
    - Master password setup flow: create verifier saat first run.
    - Test: round-trip encrypt → decrypt → match. Wrong password → throw.
    - _Requirements: Req 16.1-16.3_
    - _Design: Crypto Implementation_

  - [ ] 5.2 Implement SecretService + master password unlock flow [M]
    - `apps/main/src/services/secret-service.ts` — unlock, lock, changePassword, set, get, delete.
    - Master key di-keep memory selama session, clear saat lock.
    - Idle timer di Renderer (default 30 menit) → auto-lock.
    - Renderer event `system.lockChanged` saat status berubah.
    - IPC handlers: secret.unlock, secret.lock, secret.changePassword.
    - _Requirements: Req 16.4, 16.9_
    - _Design: Secret Lifecycle, Auto-Lock_

  - [ ] 5.3 Build master password unlock UI [M]
    - Modal yang muncul saat app start (kalau security row exists).
    - Onboarding: kalau belum ada → buat password baru dengan strength meter + warning "tidak bisa di-reset".
    - Lock screen full-screen overlay saat locked.
    - Tombol "Lock Now" di header.
    - _Requirements: Req 16.1, 16.4, Req 17.22 (onboarding step 2), Req 17.19_
    - _Design: Onboarding wizard_

  - [ ] 5.4 Implement AccountService + IPC [M]
    - `apps/main/src/services/account-service.ts` — list, bulkInsert, update, delete, export, getByFilter.
    - Custom column management: addColumn, removeColumn (hindari delete is_default).
    - Encrypt secret-typed column nilai sebelum simpan.
    - Decrypt on demand saat blok pakai (kalau vault unlocked).
    - Update Account Field block di engine.
    - _Requirements: Req 9.2-9.8, Req 16.7_
    - _Design: AccountService_

  - [ ] 5.5 Build Accounts page (spreadsheet UI) [L]
    - `/accounts` route dengan TanStack Table virtualized.
    - Inline cell editing (text, number, date, boolean).
    - Secret cell: masked display + Reveal button (minta master password sekali per session).
    - Add/remove custom column dialog.
    - Toolbar: Add Row, Import CSV/Excel, Export CSV, Bulk Delete, Filter.
    - Import wizard: file picker → preview header mapping → validation → commit.
    - _Requirements: Req 9.1, 9.3, 9.4, 9.8, Req 17.20_
    - _Design: AccountsTable feature_

  - [ ] 5.6 Implement Loop Accounts block [M]
    - `data.loop-accounts` — schema dengan filter (status, custom field), parallel concurrency (1-10).
    - Engine: iterate dengan scope `$account.<column>`.
    - Update Account Field block: `data.update-account-field` (key + value).
    - Memory budget guard: cek free memory sebelum spawn parallel >1.
    - _Requirements: Req 9.5, 9.6, 9.7_
    - _Design: Memory Budget Guard_

  - [ ] 5.7 Implement BitBrowser adapter [L]
    - `apps/main/src/adapters/bitbrowser-adapter.ts` — REST client untuk localhost:54345.
    - Methods: listProfiles, openProfile (return cdpUrl), closeProfile, updateProfile, testConnection.
    - Settings: API URL configurable, API key optional, default timeout 30s.
    - Error handling: APIDown, ProfileNotFound, ProfileBusy.
    - Unit test dengan mock fastify server.
    - _Requirements: Req 10.1, 10.3, 10.5_
    - _Design: BitBrowser Integration_

  - [ ] 5.8 Implement AdsPower adapter [M]
    - `apps/main/src/adapters/adspower-adapter.ts` — sama pola dengan BitBrowser, endpoint berbeda.
    - Methods: listProfiles, openProfile, closeProfile, testConnection.
    - _Requirements: Req 10.2, 10.5_
    - _Design: AdsPower API_

  - [ ] 5.9 Implement BitBrowser & AdsPower blocks [M]
    - `integration.bitbrowser-open-profile`, `integration.bitbrowser-close-profile`, `integration.bitbrowser-get-profile-list`, `integration.bitbrowser-get-cdp-port`, `integration.bitbrowser-update-profile`.
    - Sama untuk AdsPower (4 blok).
    - Open Profile output: cdpUrl, webPageObject (auto-attach Playwright via connectOverCDP).
    - Test: real BitBrowser local atau mock.
    - _Requirements: Req 10.1, 10.2, 10.3, 10.4_
    - _Design: blocks/integration/_

  - [ ] 5.10 Implement Loop Profiles block (BitBrowser & AdsPower) [M]
    - `integration.loop-profiles-bitbrowser`, `integration.loop-profiles-adspower`.
    - Per iterasi: openProfile → execute body → closeProfile (auto, configurable).
    - Continue on error per profile (default true).
    - Memory guard untuk concurrency.
    - _Requirements: Req 10.6, 10.7_
    - _Design: Anti-detect Loop Profiles_

  - [ ] 5.11 Implement anti-detection helper blocks [M]
    - `desktop.human-mouse-move` (already partially in 4.1 helper).
    - `desktop.smooth-scroll` (web context menggunakan JS injection).
    - `desktop.random-delay-between` (data block).
    - Workflow setting "Human-like mode" global toggle yang auto-apply ke blok yang support.
    - Auto-jitter: opsi untuk insert random delay antar blok (engine-level).
    - _Requirements: Req 11.1-11.6_
    - _Design: Anti-Detection Helpers_

  - [ ] 5.12 Build Settings → Anti-Detect tab [S]
    - UI form: BitBrowser/AdsPower API URL, API key, timeout, auto-close toggle, test connection button per provider.
    - Refresh Profile List button.
    - _Requirements: Req 17.16_
    - _Design: Settings tabs_

  - [ ] 5.13 Smoke test Phase 5 [S]
    - Demo: import 5 BitBrowser profile via CSV → workflow Loop Profiles → tiap iter open → goto google → screenshot → close → run sukses 5x.
    - Test parallel concurrency 3 → 3 browser jalan bersamaan tanpa crash → memory monitor stabil.
    - Test secret reveal: Reveal private_key → minta master password → tampil.
    - _Requirements: Phase 5 verification_


- [ ] 6. **Phase 6: Triggers, Notifications & Data Blocks Lengkap**

  Tujuan: scheduler, webhook, hotkey, browser event triggers working. Notifikasi Telegram/Discord/System/Sound. Data block lengkap (HTTP, IMAP, TOTP, Captcha, PDF, Excel, Sheets, Workflow Storage).

  Demo scenario: workflow scheduled cron `*/15 * * * *` → fetch HTTP API → kirim Telegram message → run otomatis tiap 15 menit.

  - [ ] 6.1 Implement Scheduler service (node-cron) [M]
    - `apps/main/src/infra/scheduler.ts` — manage CronJob per schedule.
    - Start saat app boot: load enabled schedules dari DB.
    - Register/unregister job.
    - Compute next_run_at after each fire.
    - Concurrency check sebelum trigger run; queue overflow drop dengan log.
    - _Requirements: Req 12.1-12.4, 12.7, 12.11_
    - _Design: Scheduler Implementation_

  - [ ] 6.2 Build Schedules page + visual cron builder [M]
    - `/schedules` route dengan tabel schedule.
    - Visual cron builder modal: dropdown every X min/hour/daily/weekly/monthly + custom cron input.
    - Enable/disable toggle per row.
    - Show next run time human-readable.
    - _Requirements: Req 12.2, 12.3_
    - _Design: Schedules page_

  - [ ] 6.3 Implement Webhook Server (fastify) [M]
    - `apps/main/src/infra/webhook-server.ts` — fastify listen di port 7878 (configurable).
    - Endpoint: POST /webhook/:workflowId.
    - Auth: header X-Automation-Token constant-time compare.
    - Bind 127.0.0.1 default, 0.0.0.0 with explicit warning.
    - Rate limit per workflow 60 req/min.
    - Body size limit 1MB.
    - Forward payload ke RunService.start dengan triggerType=webhook.
    - _Requirements: Req 12.7, 12.13, 12.14_
    - _Design: Webhook Server detail_

  - [ ] 6.4 Implement Settings → Webhook Server tab [S]
    - UI: enable toggle, port, bind address (with warning), shared secret (auto-generate button), endpoint list dengan cURL example copy button, restart server button.
    - _Requirements: Req 17.18_
    - _Design: Settings tabs_

  - [ ] 6.5 Implement remaining trigger types [M]
    - `trigger.schedule-cron`, `trigger.on-app-startup`, `trigger.global-hotkey`, `trigger.webhook`, `trigger.on-visit-url`, `trigger.element-change`, `trigger.browser-event`.
    - On Visit URL: subscribe ke CDP `Page.frameNavigated` saat ada page object di-attach.
    - Element Change: inject MutationObserver via CDP.
    - Browser Event: subscribe ke CDP events sesuai konfigurasi.
    - _Requirements: Req 12.1, 12.5, 12.6, 12.8-12.10_
    - _Design: Triggers_

  - [ ] 6.6 Implement HTTP Request adapter & block [M]
    - `apps/main/src/adapters/http-adapter.ts` — wrap got.
    - Block `data.http-request` dengan method, headers, query, body (JSON/form/raw), auth (basic/bearer), timeout.
    - Output: status, headers, body (auto-parse JSON kalau Content-Type).
    - Test: GET httpbin.org/get, POST dengan body.
    - _Requirements: Req 8.2_
    - _Design: HttpAdapter_

  - [ ] 6.7 Implement Notification adapters & blocks [M]
    - `apps/main/src/adapters/telegram-adapter.ts` — Bot API REST.
    - `apps/main/src/adapters/discord-adapter.ts` — webhook.
    - `apps/main/src/adapters/email-adapter.ts` — nodemailer SMTP.
    - System notification via Electron `Notification`.
    - `notification.play-sound` — Electron `BrowserWindow` hidden play audio file.
    - 5 blok: telegram, discord, system, email, play-sound.
    - Default channels integration di workflow finalize hook.
    - _Requirements: Req 13.1-13.5, 13.6_
    - _Design: NotificationService_

  - [ ] 6.8 Build Settings → Notifications + API Keys tab [M]
    - Notifications tab: per-channel toggle, default recipient input, Test button per channel.
    - API Keys tab: Captcha provider dropdown + key + Test button, IMAP presets (Gmail/Outlook), SMTP defaults, Telegram bot, Discord webhook, Google OAuth Connect button.
    - Semua secret field dengan Reveal flow.
    - _Requirements: Req 17.15, 17.17_
    - _Design: Settings tabs_

  - [ ] 6.9 Implement IMAP adapter & blocks [L]
    - `apps/main/src/adapters/imap-adapter.ts` — wrap imapflow + mailparser.
    - 7 blok: connect, list-mailboxes, search-emails, read-email, mark-read/unread, delete, move, disconnect.
    - Default limit 100 hasil per search.
    - Connection pooling per imapSession handle.
    - _Requirements: Req 8.7_
    - _Design: ImapAdapter_

  - [ ] 6.10 Implement TOTP block [S]
    - `data.generate-totp` — pakai otplib.
    - `data.get-totp-time-remaining`.
    - Test: known secret → known code at fixed timestamp.
    - _Requirements: Req 8.8_
    - _Design: TOTP_

  - [ ] 6.11 Implement Captcha solver adapter & blocks [M]
    - `apps/main/src/adapters/captcha-adapter.ts` — provider abstraction (2Captcha, AntiCaptcha, CapMonster).
    - 4 blok: solve-recaptcha-v2, solve-recaptcha-v3, solve-hcaptcha, solve-image-captcha.
    - Settings → API Keys per provider.
    - Error eksplisit jika belum configured: CaptchaProviderNotConfigured.
    - Auto-retry 2x kalau failure.
    - _Requirements: Req 8.9, 8.21_
    - _Design: Captcha Solver_

  - [ ] 6.12 Implement PDF & Excel granular blocks [M]
    - `data.read-pdf-text` (pdfjs-dist), `data.read-pdf-metadata`.
    - 8 Excel blok via exceljs: open-workbook, get-sheets, read-cell, read-range, write-cell, write-range, append-row, save, close.
    - Workbook handle di-cache di run scope; auto-close saat run finalize.
    - _Requirements: Req 8.5, 8.6_
    - _Design: PDF & Excel adapters_

  - [ ] 6.13 Implement Google Sheets integration [M]
    - `apps/main/src/adapters/sheets-adapter.ts` — googleapis.
    - OAuth flow embedded browser window → simpan token di secrets.
    - Auto refresh expired token.
    - 6 blok: connect, get-values, append-row, update-range, clear-range, get-metadata.
    - Settings → API Keys → Google: Connect button.
    - _Requirements: Req 8.19, 8.24_
    - _Design: Sheets Adapter_

  - [ ] 6.14 Implement Workflow Storage blocks [S]
    - 6 blok: storage-set, storage-get, storage-has, storage-delete, storage-clear, storage-list-keys.
    - Repo: workflow_storage CRUD dengan TTL handling (background sweep expired entries setiap 1 menit).
    - `{{storage.<key>}}` di TemplateResolver tersedia.
    - _Requirements: Req 8.16, Req 8.20_
    - _Design: Workflow Storage_

  - [ ] 6.15 Implement Workflow State blocks [S]
    - 3 blok: get-workflow-info, set-workflow-status, get-run-logs.
    - Engine API expose ke executor untuk introspect run state.
    - _Requirements: Req 8.17_
    - _Design: Workflow State_

  - [ ] 6.16 Implement remaining data utility blocks [M]
    - File: 8 blok (read, write, append, exists, delete, copy, move, list-directory).
    - Parsing: 5 blok (parse-json, stringify-json, parse-csv, stringify-csv, parse-html).
    - Clipboard: 3 blok (read, write, clear).
    - Random: 4 blok (number, pick-from-list, string, uuid).
    - Date: 5 blok (now, format, math, parse, diff).
    - String: 11 blok (split, join, replace, regex match, regex replace, trim, upper, lower, substring, length, includes).
    - Table: 9 blok (add-row, get-row, update-row, delete-row, filter, sort, count, iterate, insert-data).
    - Encrypted secret: 3 blok (set, get, delete).
    - _Requirements: Req 8.3, 8.4, 8.10-8.15_
    - _Design: blocks/data/_

  - [ ] 6.17 Smoke test Phase 6 [S]
    - Demo: workflow scheduled `*/5 * * * *` → fetch coingecko BTC price → if > threshold send Telegram → log "alert sent" → wait 5 min.
    - Test webhook: cURL POST ke `/webhook/<id>` → workflow trigger.
    - Test global hotkey: register Ctrl+Alt+T → press → workflow run.
    - Test notification: kirim Telegram + Discord → received di chat.
    - Test IMAP: search email "verification" → read body → parse OTP → ketik di form web.
    - _Requirements: Phase 6 verification_


- [ ] 7. **Phase 7: Workflow Management, Sub-Workflow & Advanced Control Flow**

  Tujuan: Tags, folders, version history (full UI), templates, trash. Sub-Workflow lengkap dengan input/output schema. Sisa control flow blocks (Switch, Loop semua jenis, Wait Connections, Goto, Group).

  Demo scenario: 50+ workflow di-organize dengan folder + tags. Buat library workflow "MetaMask Login" dengan input password → workflow lain panggil sebagai sub-workflow.

  - [ ] 7.1 Implement Folder + Tag system [M]
    - Folder tree: create/rename/delete/drag-drop (max depth 5).
    - Tag editor di workflow settings dengan autocomplete.
    - Tag chips di workflow card.
    - Multi-select tag filter (AND/OR mode).
    - Sidebar tree di Workflows page dengan folder expand/collapse.
    - _Requirements: Req 21.1, 21.2_
    - _Design: folders + tags table_

  - [ ] 7.2 Implement Trash (soft delete + restore) [S]
    - workflow_status: 'active' | 'trashed', dengan trashed_at.
    - Trash page (atau section di Workflows): list trashed workflow, restore button, permanent delete button.
    - Auto-permanent delete setelah 30 hari (background sweep daily).
    - Settings → Storage → "Empty Trash" button.
    - _Requirements: Req 21.7_
    - _Design: trash mechanism_

  - [ ] 7.3 Implement Templates feature [S]
    - Toggle "Mark as Template" di workflow settings.
    - Templates tab/section di Workflows page.
    - "New from Template" creates duplicate.
    - _Requirements: Req 21.4_
    - _Design: workflows.is_template column_

  - [ ] 7.4 Implement Bulk Actions di Workflows page [M]
    - Checkbox per card untuk select multiple.
    - Toolbar: Run All, Stop All, Delete All, Add Tag (dropdown), Move to Folder (dropdown), Export Selected.
    - Confirm dialog untuk destructive action.
    - _Requirements: Req 21.6_
    - _Design: Bulk actions_

  - [ ] 7.5 Implement Search Global Workflows [S]
    - Search bar di Workflows page header.
    - Match: name, description, tag, content (block names + variable names + selectors).
    - Debounce 300ms.
    - Results dengan highlight match.
    - _Requirements: Req 21.5_
    - _Design: Workflows search_

  - [ ] 7.6 Implement Sub-Workflow infrastructure [L]
    - workflows.is_library + io_schema_json column digunakan.
    - Workflow settings UI: section Inputs (array { name, type, defaultValue, required }) + Outputs (array { name, type, sourceVariable }).
    - Block `control.execute-workflow` dengan dropdown Library Workflows + dynamic form berdasarkan input schema + awaitCompletion toggle.
    - Engine: nested executeRun dengan scope isolated, recursion guard maxDepth 10, output mapping.
    - Error propagation ke parent.
    - _Requirements: Req 20_
    - _Design: Sub-Workflow_

  - [ ] 7.7 Implement export/import dependency resolution [M]
    - Export library workflow → io schema disertakan.
    - Import workflow yang panggil sub-workflow yang tidak ada → dialog "Missing Dependencies" dengan daftar.
    - User dapat resolve via select existing atau import sub-workflow file dulu.
    - _Requirements: Req 20.9, 20.10_
    - _Design: Workflow Export Format_

  - [ ] 7.8 Implement remaining control flow blocks [M]
    - `control.switch-case` dengan dynamic case branches handle.
    - `control.loop-range`, `control.loop-list`, `control.loop-while`, `control.loop-forever`.
    - `control.loop-elements` (web context, dengan caching strategy).
    - `control.break-loop`, `control.continue-loop`.
    - `control.parallel-branch` dengan branch handle dinamis.
    - `control.wait-connections` (sync point).
    - `control.checkpoint` (manual checkpoint marker).
    - `control.retry-with-backoff` (wrap blok).
    - `control.goto-block` (dengan label target + maxJumps guard).
    - _Requirements: Req 7.1, 7.2, 7.5-7.11_
    - _Design: Control Flow Blocks_

  - [ ] 7.9 Implement Group / Folder visual container [M]
    - Custom React Flow node yang menampung node lain (parent-child relationship).
    - UI: title + color picker + collapse toggle.
    - Collapsed view: kompak 1-line summary "Group X (5 nodes)".
    - Expanded: tampilkan child nodes dengan border container.
    - Edge antar group dan node luar tetap utuh.
    - _Requirements: Req 7.12, 7.13_
    - _Design: NodeGroup data model_

  - [ ] 7.10 Implement remaining web blocks (untuk completeness) [M]
    - 12 blok yang belum di Phase 2: new-window, double-click, right-click, hover, upload-file, select-dropdown, set-checkbox, focus-element, blur-element, switch-frame, switch-to-main-frame, save-asset, save-page-as-pdf, set-cookie, clear-localstorage, clear-cache, clear-cookies, get-html, get-url, get-title, get-cookie, get-all-cookies, save-to-table, loop-elements, inject-script, create-element, form-fill, block-resources, set-proxy-dynamic, get-browser-console-logs, set-dialog-handler, wait-for-dialog, get-active-element, insert-data, trigger-event, wait-element-hidden, wait-page-load, wait-for-download-complete, go-back, go-forward, switch-tab.
    - _Requirements: Req 2 (semua AC)_
    - _Design: blocks/web/_

  - [ ] 7.11 Smoke test Phase 7 [S]
    - Demo: 50 workflow di 5 folder dengan tags → search "metamask" → filter ditemukan.
    - Test sub-workflow: buat library "Login Twitter" dengan input email/password output sessionId → workflow main panggil dengan input → output diterima.
    - Test recursion guard: A panggil B panggil A → throw setelah depth 10.
    - Test bulk actions: select 3 workflow → Add Tag "production" → semua dapat tag.
    - _Requirements: Phase 7 verification_

- [ ] 8. **Phase 8: Interactive Dialogs, Onboarding & UI Polish**

  Tujuan: Interactive dialog blocks (Message Box, Input, Select, File, Folder), onboarding wizard 6-step, tray icon dengan Quick Run, theme dark/light, i18n EN+ID, all settings tabs final.

  Demo scenario: workflow yang minta konfirmasi user "Send TX?" → user klik Yes → workflow lanjut. Onboarding pertama kali jalan smooth 6 step.

  - [ ] 8.1 Implement Interactive Dialog blocks (5 blok) [L]
    - `interactive.display-message-box` dengan dynamic button handles (output handle 1 per button).
    - `interactive.display-input-dialog`, `interactive.display-select-dialog`, `interactive.display-file-dialog`, `interactive.display-folder-dialog`.
    - Dialog window: BrowserWindow always-on-top, frameless, center display tempat cursor, focus auto.
    - Headless mode handling: throw `InteractiveBlockInHeadless` kecuali defaultActionOnHeadless di-set.
    - playSound option: play notification audio saat dialog muncul.
    - _Requirements: Req 22_
    - _Design: Interactive Dialogs_

  - [ ] 8.2 Implement Onboarding Wizard (6 langkah) [L]
    - Multi-step modal/wizard dengan progress indicator.
    - Step 1 Welcome (3-slide tour).
    - Step 2 Master Password (input 2x + strength meter + warning no-reset).
    - Step 3 Default Hotkeys (capture input).
    - Step 4 Notifications (minimal 1 channel setup).
    - Step 5 Optional Integrations (skipable, redirect ke Settings).
    - Step 6 Tour 5-spotlight (react-joyride atau custom highlight overlay).
    - Save flag onboardingCompleted di settings.
    - Replay button di Settings → About.
    - _Requirements: Req 17.22, 17.23_
    - _Design: Onboarding wizard_

  - [ ] 8.3 Implement Tray icon dengan Quick Run [M]
    - Electron Tray API dengan icon dinamis (badge count untuk active runs).
    - Menu: Open, Run Last Workflow, Stop All Runs, Quit.
    - Submenu Quick Run: max 10 starred workflows dari DB.
    - Submenu Active Runs: list runs aktif dengan Stop per item.
    - Settings: Quit on close toggle (default false → minimize to tray).
    - _Requirements: Req 17.6, 17.7, 17.10, 17.11_
    - _Design: Tray icon_

  - [ ] 8.4 Implement Star/Pin to Tray feature [S]
    - Toggle "Star" pada workflow card.
    - workflows.is_starred column.
    - Tray menu auto-update saat star toggle.
    - _Requirements: Req 17.10_
    - _Design: Tray Quick Run_

  - [ ] 8.5 Implement i18n (EN + ID) [M]
    - i18next + react-i18next setup.
    - Translation files: `apps/renderer/src/i18n/{en,id}.json`.
    - Wrap semua user-facing string dengan `t('key')`.
    - Language switcher di Settings → General (auto-detect OS default).
    - Validation: missing key warning di dev mode.
    - _Requirements: Req 17.5_
    - _Design: i18n structure_

  - [ ] 8.6 Implement Theme system (Light/Dark/System) [S]
    - CSS variables untuk semua color.
    - Toggle di Settings → General; auto-detect via `prefers-color-scheme`.
    - Persist di settings.
    - _Requirements: Req 17.4_
    - _Design: Theme system_

  - [ ] 8.7 Build remaining Settings tabs [M]
    - General: theme, language, autostart, autoupdate (with Check Now), default human-like, confirmation prompts.
    - Browser: Chromium path, headless default, user-agent override, viewport, download folder, block-resources presets, human-like delay profile.
    - Hotkeys: tabel daftar dengan capture input, conflict validation, reset to default.
    - Security: change password, lock timeout, lock now, require on launch, recovery warning.
    - Storage: data location list dengan Open in Explorer, Backup (manual + auto-daily), Restore, Cleanup tools, Trash link.
    - About: app version, build hash, deps versions, license info, Check for Updates, changelog viewer, Replay Onboarding.
    - _Requirements: Req 17.12-17.21_
    - _Design: Settings tabs_

  - [ ] 8.8 Implement Backup & Restore [M]
    - Backup: ZIP semua data (`automation.db` + screenshots + recordings + images + tessdata) dengan password (AES-256 archive encryption via 7zip-bin or yauzl + own crypto).
    - Manual + scheduled auto-daily (retention 7 backup terakhir).
    - Restore: pick file → konfirmasi destructive → restart app.
    - _Requirements: Req 15.5, 15.6_
    - _Design: Backup workflow_

  - [ ] 8.9 Implement Diagnostics page [S]
    - Settings → About atau separate page.
    - Info: app version, build hash, Electron version, Playwright Chromium version, .NET runtime status (UIA helper), free disk, memory usage, workflow count, schedule count, last error.
    - "Send Error Report" button → ZIP logs + workflow definition (anonymized) → save dialog.
    - _Requirements: Req 18.6, 18.7_
    - _Design: Diagnostics_

  - [ ] 8.10 Implement crash recovery dialog [M]
    - On app start: scan runs WHERE status='running' → tampilkan dialog "N interrupted runs. Resume?" dengan list.
    - Action per run: Resume, Mark Failed, Skip.
    - Resume: restore scope dari checkpoint, mulai dari current node.
    - Browser-state-lost flag handling.
    - _Requirements: Req 14.14, Req 18.4_
    - _Design: Crash Recovery_

  - [ ] 8.11 UI Polish: animations, empty states, error boundaries [M]
    - Subtle animations untuk node highlight saat running.
    - Empty states untuk: workflows list, accounts table, logs, schedules.
    - React Error Boundary di app root + per page.
    - Loading skeletons untuk fetch.
    - _Requirements: Req 14.12, polish_
    - _Design: UI/UX_

  - [ ] 8.12 Smoke test Phase 8 [S]
    - Onboarding flow end-to-end dengan fresh user data folder.
    - Interactive dialog: workflow → Display Message Box "Confirm" → user klik Yes → handle Yes activated.
    - Tray: minimize → tray menu → Quick Run → workflow trigger.
    - Backup → Restore round-trip: state identik.
    - i18n switch ID → semua text Indonesia.
    - _Requirements: Phase 8 verification_

- [ ] 9. **Phase 9: Build, Installer, Auto-Update & Release**

  Tujuan: production build siap untuk distribusi. Auto-update working dari GitHub Releases.

  Demo scenario: user download installer .exe, install, launch, app jalan. Push update version baru → app auto-detect → install → restart.

  - [ ] 9.1 Configure electron-builder untuk Windows installer [M]
    - `electron-builder.yml` dengan target NSIS + portable.
    - Sign code (untuk hindari SmartScreen warning) — opsional, butuh certificate.
    - Compression: maximum + ASAR + ignore dev deps.
    - Target installer size: <250MB.
    - _Requirements: Req 19.6_
    - _Design: Bundle Size_

  - [ ] 9.2 Bundle UIA helper executable [S]
    - `helpers/uia-helper/publish.sh` build self-contained exe.
    - Copy ke `apps/main/resources/` saat build.
    - Verify path resolution di runtime (asar unpack untuk file binary).
    - _Requirements: Req 3.4_
    - _Design: UIA Helper deployment_

  - [ ] 9.3 Bundle Playwright Chromium [S]
    - electron-builder hook download Chromium ke resources.
    - Path resolution di runtime untuk Playwright launch.
    - _Requirements: Req 19.6_
    - _Design: Stack_

  - [ ] 9.4 Bundle Tesseract trained data (lazy load) [S]
    - Default English trained data bundled (~12MB).
    - Indonesia + bahasa lain: download lazy saat user pilih.
    - Download progress UI di Settings → Browser language picker.
    - _Requirements: Req 19.6_
    - _Design: OCR adapter, Bundle Size_

  - [ ] 9.5 Setup auto-update via electron-updater [M]
    - Configure publish target: GitHub Releases (atau S3).
    - `auto-updater` di Main: check on startup + daily.
    - UI notification non-blocking dengan Install Now/On Quit/Later.
    - Settings → General → Check for Updates manual button.
    - _Requirements: Req 18.1, 18.2_
    - _Design: Auto-Update_

  - [ ] 9.6 Setup error log rotation + Send Error Report [S]
    - Winston daily rotate dengan retention 30 hari, 100MB max.
    - Send Error Report: ZIP logs/<date>.log + workflow snapshot anonymized + system info → save dialog (no auto-upload).
    - _Requirements: Req 18.3, 18.6_
    - _Design: Logging + Error Reporting_

  - [ ] 9.7 GitHub Actions CI/CD pipeline [M]
    - Workflow `release.yml` triggered on tag `v*`:
      - Checkout, setup Node + .NET.
      - Build UIA helper.
      - Build app (electron-builder).
      - Sign (opsional).
      - Publish to GitHub Releases dengan draft.
    - Workflow `ci.yml` triggered on PR: install + lint + typecheck + test + build smoke.
    - _Requirements: development hygiene_
    - _Design: CI/CD_

  - [ ] 9.8 Write user documentation [M]
    - README.md di repo root: overview, install instruction, basic usage.
    - `/docs/` folder: getting started, block reference (auto-generate dari schemas?), recipes (airdrop farming example, scraping example, BitBrowser setup).
    - In-app help: tooltip + link ke docs.
    - _Requirements: usability_
    - _Design: Onboarding tour_

  - [ ] 9.9 Write release notes & changelog [S]
    - CHANGELOG.md dengan format Keep a Changelog.
    - Release notes per version dengan breaking changes highlighted.
    - _Requirements: development hygiene_
    - _Design: Release process_

  - [ ] 9.10 Final Manual QA Test Matrix [L]
    - Jalankan manual test matrix dari Design Testing Strategy.
    - Onboarding 6-step end-to-end.
    - Element picker web (Chrome) + win (Notepad, Discord).
    - Recorder tri-mode auto-switch.
    - BitBrowser open profile + click → close.
    - Schedule run + notification.
    - Backup + Restore round-trip.
    - Auto-update happy path (manual deploy ke GH Releases test repo).
    - Multi-monitor image matching.
    - Bukti per test: screenshot atau short video.
    - _Requirements: Quality_
    - _Design: Manual Test Matrix_

  - [ ] 9.11 Performance benchmark verification [M]
    - Cold start <3s pada PC reference (i5 gen 10, SSD, 8GB RAM, Win 10/11).
    - Block execution overhead <50ms (tracer instrumentation).
    - Memory idle <500MB, heavy run <1.5GB.
    - Editor canvas 200 nodes <100ms input lag.
    - DB query 1000 runs <200ms.
    - Installer size <250MB.
    - Bukti: numbers di laporan + screenshot Task Manager.
    - _Requirements: Req 19.1-19.6_
    - _Design: Performance Considerations_

  - [ ] 9.12 Release v1.0.0 [S]
    - Tag `v1.0.0`, push, CI build & publish.
    - Verify download installer dari GitHub Releases.
    - Verify auto-update dari v0.9.x → v1.0.0.
    - Announce di GitHub README.
    - _Requirements: Release_
    - _Design: Release process_

## Progress Tracking

Total tasks: ~110 sub-tasks across 9 phases (Phase 0 sampai 9).

| Phase | Theme | Effort Estimate | Status |
|-------|-------|------------------|--------|
| 0 | Foundation & Scaffold | ~3 hari | [ ] |
| 1 | Storage + Editor MVP | ~2 minggu | [ ] |
| 2 | Engine + Web Blocks | ~3 minggu | [ ] |
| 3 | Window Automation (UIA) | ~2 minggu | [ ] |
| 4 | Desktop + Recorder | ~2 minggu | [ ] |
| 5 | Account + Anti-Detect | ~2 minggu | [ ] |
| 6 | Triggers + Notifications + Data | ~3 minggu | [ ] |
| 7 | Workflow Mgmt + Sub-Workflow | ~2 minggu | [ ] |
| 8 | Interactive + Onboarding + Polish | ~2 minggu | [ ] |
| 9 | Build + Release | ~1 minggu | [ ] |
| **Total** | | **~19 minggu / ~5 bulan** | |

## Cross-Phase Refinement Tasks (Independent)

Task yang bisa dikerjakan paralel sambil phase utama berjalan, tidak block critical path.

- [ ] R1. Comprehensive Zod schemas untuk semua 220+ blok [Independent, M]
  - _Requirements: Req 2-13_
  - _Design: Block Schema_

- [ ] R2. Block icon set lengkap (lucide-react atau custom SVG) [Independent, S]
  - _Requirements: Req 1, Req 17_
  - _Design: Block Schema icon_

- [ ] R3. i18n translation completeness audit [Independent, S]
  - _Requirements: Req 17.5_
  - _Design: i18n_

- [ ] R4. Performance profiling per blok category [Independent, M]
  - _Requirements: Req 19.2_
  - _Design: Performance Considerations_

- [ ] R5. Security audit (manual penetration check) [Independent, M]
  - _Requirements: Req 16_
  - _Design: Security Considerations_

- [ ] R6. Accessibility (WCAG basic compliance) [Independent, M]
  - _Requirements: usability_
  - _Design: UI/UX_

- [ ] R7. Documentation auto-generator dari Zod schemas → markdown block reference [Independent, M]
  - _Requirements: documentation_
  - _Design: Block Registry_

## Notes

### Tracking & Communication

- Update status checkbox langsung di file ini saat task dikerjakan: `[ ]` → `[~]` (in progress) → `[x]` (done) atau `[!]` (blocked).
- Untuk task yang blocked, tulis alasan singkat di line di bawahnya dengan prefix `> Blocked:`.
- Setelah selesai phase, update tabel "Progress Tracking" dan tambah catatan tanggal selesai.

### Out-of-Spec Discoveries

Saat implementasi, kemungkinan ada hal yang tidak ter-cover di requirements/design. Process:

1. **Minor (tidak ubah arsitektur)**: catat di section ini sebagai "Discovery Notes" + langsung lanjut.
2. **Medium (ubah behavior tapi tidak ubah requirements)**: stop task, update design.md, lanjutkan task.
3. **Major (perlu requirement baru)**: stop task, diskusi dengan stakeholder, update requirements.md → design.md → tasks.md, lanjutkan.

### Discovery Notes

(Diisi saat ada penemuan selama implementasi.)

### Definition of Done per Task

- [ ] Code written sesuai design section.
- [ ] Type-check pass (`tsc --noEmit`).
- [ ] Lint pass (`eslint`).
- [ ] Unit test minimal (untuk Service / Engine / Adapter wajib).
- [ ] Integration test kalau melibatkan IPC atau sub-process.
- [ ] Dokumentasi inline (JSDoc untuk public function + komentar untuk magic number/heuristic).
- [ ] Manual smoke test dari demo scenario kalau task adalah feature user-facing.
- [ ] PR review (kalau team) atau self-review checklist.

### Definition of Done per Phase

- [ ] Semua sub-task di phase status `[x]`.
- [ ] Smoke test phase pass dengan bukti (screenshot/video).
- [ ] Documentation update (CHANGELOG draft).
- [ ] No regression dari phase sebelumnya.
- [ ] Tag git internal `phase-N-complete` untuk milestone marker.

### Risk Register

Risiko yang perlu dimonitor selama implementasi:

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Playwright Chromium update breaking change | Medium | High | Pin version, test full E2E sebelum upgrade quarterly |
| BitBrowser/AdsPower API berubah | Medium | High | Adapter layer terisolasi; cover dengan integration test mock |
| .NET runtime change-of-policy | Low | Medium | Self-contained build, tidak bergantung user install runtime |
| OpenCV native binding crash di Windows | Low | High | Fallback: pakai sharp + manual matchTemplate kalau OpenCV gagal load |
| Memory leak di long-running schedule | Medium | High | Heap snapshot di Phase 9 manual QA; auto-restart engine setelah 100 runs |
| Anti-detect site update detection logic | High | Medium | Dokumentasi human-like best practice di docs; user responsibility |
| User lupa master password (no recovery) | High | High | Warning eksplisit di onboarding step 2; user wajib write down |
