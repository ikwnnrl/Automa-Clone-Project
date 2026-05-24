# Automation

Local-first desktop RPA application for Windows. Combines visual workflow
authoring (à la Automa) with native Windows UI Automation, browser CDP
attach, and tri-mode recording (web, window, macro).

> **Status:** Phase 0 (Foundation) complete. See `.kiro/specs/automation/`
> for the full requirements, design, and implementation plan.

## Quick start

```sh
# Prerequisites: Node 20+, pnpm 11+
pnpm install
pnpm typecheck     # type-check all workspaces
pnpm test          # run all tests
pnpm dev           # launch Electron dev mode
```

The dev command launches a window with a "Ping Main process" button that
exercises the renderer → preload → main → IPC router round-trip.

## Project layout

```
apps/
  main/           Electron Main process (Node + Electron)
  renderer/       React UI (Vite, Tailwind)
  preload/        contextBridge — exposes window.ipc
packages/
  shared-types/   Cross-process types & Zod schemas
  block-schemas/  Block definitions (populated Phase 2+)
helpers/
  uia-helper/     C# .NET UIA bridge (Phase 3+)
.kiro/specs/automation/
  requirements.md  23 requirements, EARS format
  design.md        Architecture & implementation guide
  tasks.md         9-phase plan, ~110 tasks
```

## Roadmap

| Phase | Theme | Status |
|-------|-------|--------|
| 0 | Foundation & Scaffold | ✅ done |
| 1 | Storage + Editor MVP | ⏳ next |
| 2 | Engine + Web Blocks | ⏳ |
| 3 | Window Automation (UIA) | ⏳ |
| 4 | Desktop + Recorder | ⏳ |
| 5 | Account + Anti-Detect | ⏳ |
| 6 | Triggers + Notifications | ⏳ |
| 7 | Workflow Mgmt + Sub-Workflow | ⏳ |
| 8 | Interactive + Onboarding | ⏳ |
| 9 | Build + Release | ⏳ |

## License

MIT (planned). All third-party deps retain their respective licenses.
