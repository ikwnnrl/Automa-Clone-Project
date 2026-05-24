# Next Steps & Project Status

> **Tujuan file ini:** snapshot lengkap state project Automation untuk backup
> dan resume. Kalau Anda kembali setelah jeda lama (atau di mesin lain),
> file ini adalah titik awal — tanpa perlu baca semua chat history.

**Last updated:** 2026-05-24
**Status keseluruhan:** Phase 0 selesai, siap mulai Phase 1
**Repo:** https://github.com/ikwnnrl/Automa-Clone-Project
**Latest commit:** `6b0b8d0` — docs: add NEXT_STEPS.md
**Active task:** belum dimulai (next: task **1.1** — SQLite migration runner)

---

## TL;DR — Resume dalam 30 detik

1. Clone repo: `git clone https://github.com/ikwnnrl/Automa-Clone-Project.git`
2. Install deps: `pnpm install` (butuh Node 20+, pnpm 11+)
3. Smoke test: `pnpm dev` — window dengan tombol "Ping Main" muncul
4. Lanjut: kerjakan **Phase 1** dari `.kiro/specs/automation/tasks.md`,
   mulai dari task **1.1** (SQLite migration runner)

---

## Apa yang Sudah Selesai

### Spec Documents (3 dokumen, di-lock)

| File | Status | Isi |
|------|--------|-----|
| `.kiro/specs/automation/requirements.md` | ✅ done | 23 requirement, ~310 acceptance criteria, EARS format |
| `.kiro/specs/automation/design.md` | ✅ done | 16 sections, ~2300 LOC arsitektur lengkap |
| `.kiro/specs/automation/tasks.md` | ✅ done | 9 fase, ~110 sub-task dengan dependency graph |

### Phase 0 — Foundation & Scaffold (✅ selesai)

Bukti selesai: `pnpm dev` launch Electron app, klik "Ping Main process"
return version + electronVersion + platform + timestamp.

Yang dibangun di Phase 0:

- pnpm monorepo dengan 6 workspace (`apps/main`, `apps/renderer`,
  `apps/preload`, `packages/shared-types`, `packages/block-schemas`,
  `helpers/uia-helper` placeholder)
- Electron 32 + Vite + React 18 + TypeScript dengan project references
- Type-safe IPC bridge (`window.ipc.invoke('system.ping', {})`)
  dengan validasi Zod, dukung 2 channel: `system.ping`, `system.log`
- Tailwind CSS dengan theme tokens light/dark
- Zustand session store + React Query QueryClientProvider
- Winston logger dengan daily rotation 30 hari / 100MB
- Vitest test runner — 8 test pass (4 shared-types, 1 block-schemas,
  2 renderer, 1 main)
- ESLint flat config + Prettier + Husky pre-commit
- `.github/workflows/ci.yml` — Windows runner, install + build packages
  + typecheck + lint + test

---

## Apa yang Sedang/Berikut Dikerjakan

### Phase 1 — Storage Layer & Workflow Editor MVP (⏳ next)

**Tujuan akhir Phase 1:** user bisa create workflow, drag node ke canvas,
hubungkan, save/load. Workflow tersimpan di SQLite dengan version history.
Belum ada eksekusi — hanya editor + storage.

**Demo scenario yang harus working setelah Phase 1:**
buat workflow → drag 3 placeholder node → connect → save → close app →
reopen → workflow utuh. Versi history bisa restore ke versi lama.

**Effort estimate:** ~2 minggu solo developer (15 sub-task).

**Urutan task Phase 1 (kerjakan sekuensial, kecuali ditandai parallel):**

1. **1.1** SQLite database connection + migration runner [M] — pakai
   better-sqlite3, WAL mode, auto-run migrations di app boot
2. **1.2** Migration `001_initial.sql` [M] — 14 tabel sesuai design,
   seed account_columns default
3. **1.3** Repository pattern untuk workflows [M] — list, get, create,
   update, softDelete, restore, duplicate
4. **1.4** WorkflowService (Layer 2) [M] — wrap repo + business logic
   (Zod validate, version snapshot, conflict resolution)
5. **1.5** Workflow IPC handlers [S] — wire 11 channel
6. **1.6** Base React Flow canvas [L] — provider + viewport + custom
   node renderer + edges + minimap
7. **1.7** Output handle UI dengan progressive visibility [M] — color
   coding + tooltip + quick-add menu + show-all toggle
8. **1.8** Block palette sidebar kiri [M] — kategori grouping + fuzzy
   search (5-10 placeholder block schemas)
9. **1.9** Property panel sidebar kanan [L] — tab General/Advanced/OnError
   + form generator dari Zod schema + autocomplete `{{var}}`
10. **1.10** Workflow store (Zustand) + auto-save [M] — undo/redo 50
    langkah, autosave 60s
11. **1.11** Workflows list page [M] — grid card UI
12. **1.12** Workflow editor route + toolbar [M]
13. **1.13** Workflow versioning + history panel [M] — retention 30
    user + 5 autosave
14. **1.14** Export/import workflow JSON [M]
15. **1.15** Smoke test Phase 1 [S]

**Mulai dari mana:** task **1.1** (SQLite + migration runner). Detail
lengkap setiap task ada di `.kiro/specs/automation/tasks.md` line ~80.

---

## Roadmap Lengkap (9 Fase)

| # | Fase | Status | Estimasi | Catatan |
|---|------|--------|----------|---------|
| 0 | Foundation & Scaffold | ✅ done | 3 hari | commit `f232c72` |
| 1 | Storage + Editor MVP | ⏳ next | ~2 minggu | mulai task 1.1 |
| 2 | Engine + Web Blocks | ⏳ | ~3 minggu | Playwright + 15 web blok pertama |
| 3 | Window Automation (UIA) | ⏳ | ~2 minggu | C# helper, butuh .NET 8 SDK |
| 4 | Desktop + Recorder Tri-Mode | ⏳ | ~2 minggu | uiohook-napi, OpenCV, Tesseract |
| 5 | Account + Anti-Detect | ⏳ | ~2 minggu | BitBrowser/AdsPower integration |
| 6 | Triggers + Notif + Data | ⏳ | ~3 minggu | scheduler, IMAP, TOTP, captcha, sheets |
| 7 | Workflow Mgmt + Sub-Workflow | ⏳ | ~2 minggu | tags, folders, version, sub-workflow |
| 8 | Interactive + Onboarding + Polish | ⏳ | ~2 minggu | dialog, onboarding 6-step, tray |
| 9 | Build + Release | ⏳ | ~1 minggu | electron-builder, auto-update, GH Releases |
| **Total** | | | **~19 minggu / ~5 bulan** | solo dev; team 2 orang ~10-12 minggu |

Dependency graph antar fase: lihat `.kiro/specs/automation/tasks.md`
section "Task Dependency Graph" (JSON encoded). Phase 6 bisa
dikerjakan paralel dengan 3-5 kalau tim ada bandwidth.

---

## Cara Resume Kalau Anda Sudah Lupa

### Skenario A: Lanjut di mesin yang sama, beberapa hari kemudian

```sh
cd "F:\Project Automa"
git pull                  # ambil perubahan terbaru kalau ada
pnpm install              # sync deps (cepat kalau lockfile sama)
pnpm test                 # pastikan semua hijau
pnpm dev                  # smoke test — window muncul, klik Ping
```

Lalu buka `.kiro/specs/automation/tasks.md`, cari task pertama yang
masih `[ ]` di phase aktif.

### Skenario B: Mesin baru / fresh install

Prerequisites:
- **Node 20+** (saya pakai v22.15.1) — install dari https://nodejs.org
- **pnpm 11+** — install via `npm install -g pnpm` atau corepack
- **Git** — https://git-scm.com
- **.NET 8 SDK** — hanya butuh saat mulai Phase 3
  (https://dotnet.microsoft.com/download)
- **Visual Studio Code** atau editor lain

Steps:
```sh
git clone https://github.com/ikwnnrl/Automa-Clone-Project.git
cd Automa-Clone-Project
pnpm install
pnpm --filter @automation/shared-types build
pnpm --filter @automation/block-schemas build
pnpm --filter @automation/preload build
pnpm typecheck            # harus 0 error
pnpm test                 # 8 test pass
pnpm dev                  # window muncul
```

Kalau ada error di `pnpm install`, kemungkinan electron binary belum
di-download. Solusi:
```sh
node node_modules/.pnpm/electron@*/node_modules/electron/install.js
```

### Skenario C: Resume conversation dengan AI agent

Kalau Anda mulai conversation baru dengan AI dan ingin lanjut project:

**Prompt template:**
> Saya punya project Automation (clone Automa + Power Automate Desktop)
> di repo https://github.com/ikwnnrl/Automa-Clone-Project. Phase 0 sudah
> selesai, sekarang mau lanjut ke Phase 1. Tolong baca dulu file ini:
>
> 1. `.kiro/specs/automation/requirements.md` — apa yang harus dibuat
> 2. `.kiro/specs/automation/design.md` — bagaimana cara buatnya
> 3. `.kiro/specs/automation/tasks.md` — urutan task
> 4. `NEXT_STEPS.md` — current state & rencana
>
> Setelah baca, mulai kerjakan task 1.1 dari tasks.md.

---

## Keputusan Penting yang Sudah Diambil

Catatan ini supaya kita tidak debate ulang hal yang sudah disepakati.

### Stack & Arsitektur

- **Platform:** Windows-only di MVP. Mac/Linux di v1.1+.
- **Framework:** Electron 32 (bukan Tauri/native) — ekosistem matang.
- **UI:** React 18 + Vite + Tailwind + shadcn/ui (bukan Vue, walau Automa asli pakai Vue).
- **State:** Zustand + React Query. Bukan Redux (terlalu boilerplate).
- **DB:** SQLite via better-sqlite3 dengan WAL mode.
- **Web automation:** Playwright + CDP attach (bukan Puppeteer).
- **Win automation:** C# helper process via FlaUI (bukan native C++ addon
  — alasan: maintenance cost lebih rendah, trade-off bundle +30MB).
- **Monorepo:** pnpm workspaces (bukan Lerna/Nx — overhead tidak perlu).

### Behavior Kunci

- **Per-block output handles** sebagai first-class feature:
  setiap blok punya `success` + `error` + handle khusus per tipe
  (If→true/false, Loop→iterate/done, Switch→per case, dst).
- **Reference Data Syntax:** `{{previousData}}` (implicit pipeline),
  `{{loopData.field}}`, `{{variables.x}}`, filter pipe (`| uppercase`),
  inline generator (`{{random.uuid}}`).
- **Recorder tri-mode:** auto-detect web (CDP) / win (UIA) / macro
  (uiohook + image fallback).
- **Master password tidak bisa di-reset** — keputusan demi security real.
  Warning eksplisit di onboarding.
- **Local-first:** SQLite + filesystem, no cloud, no telemetry.
- **Sensitive data:** AES-256-GCM dengan kunci dari Argon2id KDF.

### Limitasi yang Diterima (Out of Scope MVP)

Lihat Req 23 di requirements.md. Ringkasnya:
- Mac/Linux deferred ke v1.1+
- Cloud sync, marketplace, team collaboration deferred
- Mobile companion app deferred
- LLM/AI workflow generator deferred
- Network interception/modification, WebSocket native, SQL native deferred
- Windows Registry access, printer control deferred
- Browser support: Chromium-based saja (Chrome, Edge, Brave, BitBrowser,
  AdsPower). Firefox/Safari deferred.

### Default Value yang Sudah Disepakati

- Webhook server: port 7878, bind 127.0.0.1, optional `X-Automation-Token`
- Workflow Storage: scope per workflow (opsi `global` shared)
- TOTP: SHA1, 6 digit, 30s period (RFC 6238 standard)
- IMAP search: max 100 hasil per call
- Goto Block: max 1000 jumps (anti infinite loop)
- Sub-Workflow: max 10 depth (anti recursion)
- Concurrent runs: max 3 default, FIFO antri
- Auto-save: setiap 60 detik
- Version history: 30 user + 5 autosave (FIFO)
- Trash retention: 30 hari soft delete
- Auto-screenshot on error: ON untuk web/win/desktop, OFF untuk data/control
- Lock timeout: 30 menit idle
- Pre-warm engines: ON default (bisa disable di Settings → General)

---

## Yang Perlu Anda Persiapkan untuk Lanjut

Sebelum mulai Phase 1, pastikan environment siap:

- [ ] Node 20+ ter-install
- [ ] pnpm 11+ ter-install
- [ ] Git ter-install
- [ ] Editor (VS Code recommended) dengan extension:
  - ESLint
  - Prettier
  - TypeScript (built-in)
  - Tailwind CSS IntelliSense
- [ ] Repo ter-clone dan `pnpm dev` bisa launch

Untuk Phase 3+ akan butuh tambahan:
- [ ] .NET 8 SDK (Phase 3 — UIA helper)

Untuk Phase 5+ akan butuh tambahan:
- [ ] BitBrowser dan/atau AdsPower ter-install (untuk integration testing)

---

## Risk Register (Yang Perlu Diwaspadai)

Diambil dari `tasks.md`:

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Playwright/Chromium update breaking | Sedang | Tinggi | Pin version, full E2E test sebelum upgrade |
| BitBrowser/AdsPower API berubah | Sedang | Tinggi | Adapter layer terisolasi + integration test mock |
| OpenCV native binding crash di Windows | Rendah | Tinggi | Fallback ke sharp + manual matchTemplate |
| Memory leak di scheduled run jangka panjang | Sedang | Tinggi | Heap snapshot di Phase 9 + auto-restart engine setelah 100 runs |
| Anti-detect site update detection logic | Tinggi | Sedang | Dokumentasi human-like best practice; tanggung jawab user |
| User lupa master password (no recovery) | Tinggi | Tinggi | Warning eksplisit di onboarding step 2 |

---

## Discovery Notes (Hal yang Ditemukan Selama Implementasi)

Catat hal yang muncul di luar spec saat coding, supaya tidak terulang
atau bisa di-resolve nanti:

### Phase 0 Discoveries

1. **PowerShell execution policy** memblok npm/pnpm langsung di Windows
   default. Workaround: pakai `cmd /c "npm ..."`. Permanen: jalankan
   `Set-ExecutionPolicy RemoteSigned -Scope CurrentUser` (perlu admin).
2. **pnpm 11 deprecate** field `pnpm.onlyBuiltDependencies` di
   `package.json` — pindah ke `pnpm-workspace.yaml`. Tanpa ini, electron
   build script di-skip (security default v10+).
3. **TypeScript paths** di monorepo problematik karena `rootDir`
   constraint. Solusi: setiap package build sendiri ke `dist/`,
   pakai project references untuk dependency tracking.
4. **electron-vite** convention: output di `out/{main,preload,renderer}`
   (bukan `dist/`). `package.json` field `main` harus tunjuk
   `./out/main/index.js` supaya `electron-vite dev` find entry.
5. **vitest** crash kalau workspace tidak punya test file. Solusi:
   `passWithNoTests: true` di vitest config per workspace.

(Tambahkan discovery baru di sini saat menemukan saat implementasi.)

---

## Backup Strategy

### Apa yang harus di-backup

✅ **Wajib backup (sudah otomatis di Git push):**
- Source code di `apps/`, `packages/`, `helpers/`
- Spec docs di `.kiro/specs/automation/`
- Configuration: `package.json`, `pnpm-workspace.yaml`, `tsconfig.*`,
  `eslint.config.js`, `.prettierrc.json`, dll
- CI workflow di `.github/workflows/`
- File ini (`NEXT_STEPS.md`) dan `README.md`

❌ **TIDAK perlu backup (sudah di `.gitignore`):**
- `node_modules/` — bisa restore via `pnpm install`
- `apps/main/out/`, `apps/main/dist/` — build artifact
- `packages/*/dist/` — build artifact
- `coverage/`, `.vite-cache/` — temporary
- `*.log` files

### Cara Backup

**Yang sudah aktif:** GitHub repo di
https://github.com/ikwnnrl/Automa-Clone-Project — setiap `git push`
backup ke server GitHub.

**Tambahan opsional:**
- Mirror ke GitLab atau Bitbucket
- Local backup folder: `git bundle create automation-backup.bundle --all`

### Cara Restore Penuh

```sh
git clone https://github.com/ikwnnrl/Automa-Clone-Project.git
cd Automa-Clone-Project
pnpm install
pnpm typecheck   # verify lingkungan ok
pnpm test        # verify functionality
pnpm dev         # smoke test
```

---

## Cara Update File Ini Setiap Fase Selesai

Setiap kali phase selesai, update minimal:

1. **TL;DR** section — update phase aktif
2. **Apa yang Sudah Selesai** — tambah phase yang baru selesai
3. **Apa yang Sedang/Berikut** — pindah ke phase berikutnya
4. **Roadmap Lengkap** table — update status checkbox dan commit hash
5. **Discovery Notes** — tambah hal baru yang ditemukan
6. **Risk Register** — update kalau ada risiko baru atau yang tertangani

Lalu commit:
```sh
git add NEXT_STEPS.md
git commit -m "docs: update NEXT_STEPS — phase X complete"
git push
```

---

## Referensi Cepat — File Kunci

| Tujuan | File |
|--------|------|
| Apa yang harus dibuat (functional) | `.kiro/specs/automation/requirements.md` |
| Bagaimana arsitekturnya | `.kiro/specs/automation/design.md` |
| Daftar task implementasi | `.kiro/specs/automation/tasks.md` |
| Status & next steps (file ini) | `NEXT_STEPS.md` |
| **Project tracking protocol (auto-rules untuk AI)** | `.kiro/steering/project-tracking-protocol.md` |
| Quick start untuk developer baru | `README.md` |
| CI configuration | `.github/workflows/ci.yml` |
| Workspace setup | `pnpm-workspace.yaml`, `package.json` |
| TypeScript shared config | `tsconfig.base.json` |
| Code style | `.prettierrc.json`, `eslint.config.js`, `.editorconfig` |
| Git ignore rules | `.gitignore`, `.gitattributes` |

---

## Kontak / Koordinasi

Kalau Anda kerjakan team:

- **Owner / decision maker:** ikwnnrl
- **Repo:** https://github.com/ikwnnrl/Automa-Clone-Project
- **Issue tracker:** GitHub Issues (belum aktif, opsional aktivasi)
- **Discussion:** GitHub Discussions (belum aktif)

---

## Session Log

> **Format protocol:** lihat `.kiro/steering/project-tracking-protocol.md`.
> Entry baru ditempatkan di **paling atas** (descending — terbaru dulu).

### 2026-05-24 — Setup Project Tracking Protocol

**Worked on:** governance — buat steering rule + Session Log formal

**Done:**
- Buat `.kiro/steering/project-tracking-protocol.md` sebagai workspace
  steering rule (auto-included tiap session AI agent)
- Definisi protocol: status marker (`[ ]/[~]/[x]/[!]`), Session Log
  format wajib, commit cadence, AI behavior rules
- Restrukturisasi `NEXT_STEPS.md`: ganti section "Notes from Last Session"
  ad-hoc dengan section "Session Log" formal yang scalable
- Update header `Active task` field

**Decisions:**
- Session Log letaknya di `NEXT_STEPS.md` (bukan file terpisah) supaya
  satu file = satu sumber kebenaran untuk continuity
- Format entry wajib (bukan opsional) supaya AI agent sessions
  konsisten across time
- Commit policy: WIP commit di end of session walaupun task belum selesai

**Next action (untuk session berikutnya):**
- Verifikasi CI run di https://github.com/ikwnnrl/Automa-Clone-Project/actions
- Mulai task **1.1** dari `tasks.md` (SQLite migration runner)
  — tandai `[~]` saat mulai

**Commits made:**
- `<pending>` — docs: add project tracking protocol + restructure session log

---

### 2026-05-24 — Phase 0 Backup & Documentation

**Worked on:** documentation — buat NEXT_STEPS.md untuk continuity

**Done:**
- Push Phase 0 commit `f232c72` ke GitHub repo baru
  (https://github.com/ikwnnrl/Automa-Clone-Project)
- Setup remote `origin`, branch `main` tracking ke `origin/main`
- Tambah `.gitattributes` untuk normalisasi line ending (LF) lintas platform
- Tambah `.github/workflows/ci.yml` — Windows runner, install + build
  packages + typecheck + lint + test
- Buat `NEXT_STEPS.md` (420 baris) sebagai snapshot lengkap project state
  untuk backup dan resume — commit `6b0b8d0`

**Decisions:**
- Branch strategy: push langsung ke `main` di awal repo (kosong, no PR
  needed). Future commits ikut PR-driven workflow
- File backup tunggal: `NEXT_STEPS.md` di root repo (bukan multiple files)
- CI di Windows runner saja (sesuai target platform MVP, bukan matrix)

**Commits made:**
- `f232c72` — feat: phase 0 foundation - electron + react + typescript scaffold
- `6b0b8d0` — docs: add NEXT_STEPS.md - project status & resume guide

---

### 2026-05-24 — Phase 0 Implementation (Initial)

**Worked on:** task 0.1 - 0.8 (Foundation & Scaffold)

**Done:**
- pnpm monorepo structure: 6 workspace
  (`apps/{main,renderer,preload}`, `packages/{shared-types,block-schemas}`,
  `helpers/uia-helper` placeholder)
- Electron 32 + Vite + React 18 + TypeScript dengan project references
- Type-safe IPC bridge (channel: `system.ping`, `system.log`) +
  Zod request validation
- Tailwind CSS dengan light/dark theme tokens (handle color palette
  matched ke design.md Req 1.11)
- Zustand session store + React Query QueryClientProvider
- Winston logger dengan daily rotation 30 hari / 100MB
- Vitest test runner — 8 test pass: 4 shared-types, 1 block-schemas,
  2 renderer (App component), 1 main (router map)
- ESLint flat config v9 + Prettier + Husky pre-commit
- Build verified: `pnpm dev` launch electron app, click Ping → return
  pong + version + electronVersion + platform + timestamp

**Discoveries:**
- PowerShell execution policy memblok npm/pnpm langsung — workaround
  pakai `cmd /c "npm ..."`. Permanen via `Set-ExecutionPolicy` butuh admin
- pnpm 11 deprecate `pnpm.onlyBuiltDependencies` di package.json — pindah
  ke `pnpm-workspace.yaml`. Tanpa ini electron build script di-skip
  (security default v10+)
- TypeScript paths di monorepo problematik karena `rootDir` constraint.
  Solusi: setiap package build sendiri ke `dist/`, pakai project references
- electron-vite output convention: `out/{main,preload,renderer}` (bukan
  `dist/`). `package.json.main` harus tunjuk `./out/main/index.js`
- vitest crash kalau workspace tidak punya test file — fix dengan
  `passWithNoTests: true` per workspace

**Commits made:**
- `f232c72` — feat: phase 0 foundation

---

## TODO Immediate (Sebelum Mulai Phase 1)

Tracker ringkas untuk hal kecil yang harus dilakukan sebelum task 1.1.

- [ ] Verifikasi CI run pertama di
  https://github.com/ikwnnrl/Automa-Clone-Project/actions — kalau gagal,
  fix script atau dependency
- [ ] (Opsional) Aktifkan branch protection di GitHub Settings →
  Branches → Add rule untuk `main`: require CI pass + 1 review
- [ ] (Opsional) Buat labels di Issues: `phase-1`, `phase-2`, ...,
  `bug`, `enhancement`, `blocked` untuk tracking

