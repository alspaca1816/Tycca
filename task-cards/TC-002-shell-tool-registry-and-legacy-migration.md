# TC-002: Application Shell, ToolRegistry, Shared UI Kit, and Legacy 7 Tools Migration

- **Task ID:** `TC-002`
- **Title:** Application Shell, ToolRegistry, Shared UI Kit, and Legacy 7 Tools Migration
- **Priority:** P0 (Blocker)
- **Status:** Implemented (independently audited 2026-12-07 — PASS with documentation corrections)
- **Dependencies:** `TC-001`
- **Related Requirements:** `FR-LEG-01`, `NFR-SEC-01`, `NFR-SEC-02`, `NFR-SEC-03`, `NFR-A11Y-01`, `NFR-TST-01`
- **Related ADRs:** `ADR-0001`, `ADR-0003`, `ADR-0005`, `ADR-0006`

## 1. Objective
Implement the modular application shell (`src/main.ts`), `ToolRegistry` (`src/core/tool-registry.ts`), UI preferences persistence helper (`src/core/storage.ts`), shared terminal UI components (`src/ui/components.ts`), and migrate all seven existing baseline tools (`json`, `base64`, `url`, `hash`, `uuid`, `ts`, `case`) into isolated `*.core.ts` and `*.view.ts` modules with full unit and integration regression tests.

## 2. Context
The baseline `index.html` implements 7 tools inside a single IIFE (`TOOL_META`) with `localStorage.getItem("devToolbox.tool")` and keyboard shortcuts `1`–`7`. Per `ADR-0003` and `ADR-0005`, we must preserve 100% of existing tool functionality and shortcuts `1`–`7` while migrating `devToolbox.tool` to `devToolbox.prefs.v1` and isolating pure tool logic (`*.core.ts`) from DOM rendering (`*.view.ts`).

## 3. Target Areas
- `src/core/tool-registry.ts` (**update/extend — pre-existing type-only module** already defining `ToolCategory`, `ToolContext` (`copy`, `setStatusHint`), and `ToolDefinition` with `mount()` returning `void | (() => void)`; conform to this contract, and update its `shortcutKey` doc-comment to match `ADR-0003`'s ratified `Alt+1`..`Alt+3` / `[` `]` strategy)
- `src/core/storage.ts` (create — manages `devToolbox.prefs.v1`, schema-validates it, and migrates legacy `devToolbox.tool` per `NFR-SEC-03`)
- `src/core/clipboard.ts` (create — clipboard copy + `#toast` feedback)
- `src/ui/components.ts` (create — safe DOM builders using `textContent` / `createElement`)
- `src/tools/index.ts` (create — ordered array of registered `ToolDefinition` modules)
- `src/tools/json/{json.core.ts,json.view.ts}` (create)
- `src/tools/base64/{base64.core.ts,base64.view.ts}` (create)
- `src/tools/url/{url.core.ts,url.view.ts}` (create)
- `src/tools/hash/{hash.core.ts,hash.view.ts}` (create)
- `src/tools/uuid/{uuid.core.ts,uuid.view.ts}` (create)
- `src/tools/ts/{ts.core.ts,ts.view.ts}` (create)
- `src/tools/case/{case.core.ts,case.view.ts}` (create)
- `src/main.ts` (create)
- `vitest.config.ts` (update — activate coverage thresholds per `docs/TESTING.md` §3, with exclusions for `src/main.ts` and type-only modules)
- `tests/unit/legacy-tools.test.ts` (create)
- `tests/unit/storage.test.ts` (create — storage & migration tests per `NFR-SEC-03`)
- `tests/integration/shell.test.ts` (create)

## 4. Constraints
- Every existing tool (`json`, `base64`, `url`, `hash`, `uuid`, `ts`, `case`) must preserve its exact behavior, inputs, buttons, error messages, and keyboard shortcuts `1`–`7`.
- Never use `innerHTML` with user-supplied data.
- Never store any user inputs or tool outputs in `localStorage` or `sessionStorage`.
- All interactive controls must include accessible `<label>` or `aria-label` attributes, and output/error containers must use `aria-live="polite"`.
- Clean up timers (e.g., `ts` tool's 1-second `setInterval`) when a tool unmounts or switches if applicable.

## 5. Acceptance Criteria
1. Rendering `src/main.ts` mounts the terminal chrome, sidebar navigation for all 7 tools, `<main>` workspace, and `.statusbar`.
2. Keys `1`–`7` switch between `json`, `base64`, `url`, `hash`, `uuid`, `ts`, and `case` when focus is outside form inputs (`INPUT`, `TEXTAREA`, `SELECT`), and `[` / `]` cycle previous/next tool.
3. Active tool ID persists in `localStorage` under `devToolbox.prefs.v1` and migrates any existing `devToolbox.tool` key with the exact semantics of `NFR-SEC-03`: legacy value validated against registered tool IDs (invalid/unregistered → default `json`); legacy key removed **only after** `devToolbox.prefs.v1` is successfully written; `prefs.v1` schema-validated on read (unknown keys/invalid values dropped, corrupt JSON reset to defaults); no tool input or output is ever persisted.
4. All 7 legacy tools pass unit tests for normal, empty, and invalid inputs (including JSON error position snippet, Unicode Base64, URL `+` decoding, SHA-256 hex digest, UUID v4 format, Unix s/ms auto-detection, and all 8 casing conversions).
5. Zero `innerHTML` assignments with user input exist in `src/`.
6. Accessibility per `NFR-A11Y-01`: every interactive control has a `<label>` or `aria-label`; all controls are keyboard-reachable and operable (`Tab` order, `1`–`7` shortcuts, `[` / `]` cycling); visible `:focus` styles are present for interactive elements; navigation uses semantic `<nav>` + `<button>` elements; error/status outputs render into `aria-live="polite"` / `role="alert"` regions.
7. `vitest.config.ts` enforces coverage thresholds (`src/tools/**/*.core.ts` >= 90% line/branch; `src/core/**/*.ts` >= 85% line, excluding type-only and bootstrap modules) per `docs/TESTING.md` §3.

## 6. Tests
- `tests/unit/legacy-tools.test.ts`: Unit tests covering `json.core.ts`, `base64.core.ts`, `url.core.ts`, `hash.core.ts`, `uuid.core.ts`, `ts.core.ts`, and `case.core.ts`.
- `tests/unit/storage.test.ts`: Migration & persistence tests — valid legacy `devToolbox.tool` migrated into `devToolbox.prefs.v1`; invalid/unregistered legacy value falls back to `json` and the legacy key is still removed after the write; removal does not occur if the `prefs.v1` write fails (simulated `localStorage` quota/security error); corrupt `prefs.v1` JSON resets to defaults; unknown keys/invalid values dropped on read; no user-input persistence in any path.
- `tests/integration/shell.test.ts`: `happy-dom` tests verifying tool navigation clicks, `1`–`7` keyboard shortcuts, `[` / `]` cycling, copy toast feedback, `devToolbox.prefs.v1` persistence without storing inputs, and `NFR-A11Y-01` assertions (accessible names, ARIA live regions, semantic roles, keyboard operability, visible `:focus` CSS presence).
- Run: `npm run typecheck && npm run test && npm run build`.

## 7. Out of Scope
- Service Worker and Web App Manifest (`TC-003`).
- New core tools `TOOL-01` through `TOOL-06` (`TC-004`–`TC-009`).

## 8. Deliverables
- Modular shell, registry, storage, UI kit, and all 7 migrated legacy tool modules.
- Passing Level 1 and Level 2 test suites with execution evidence.

## 9. Implementation Note (independent audit, 2026-12-07)
Implemented and verified. The delivered file set matches Sections 3–4 with one addition: `index.html` was also reduced to the minimal Vite entry point (`<div id="app">` + module script) as part of this task, because the shell and tool panels are now generated by `src/main.ts` via the registry (the file had been listed as a `TC-001`-scoped change). `vitest.config.ts` activates the coverage thresholds per AC7; `src/core/tool-registry.ts` became a runtime module in this task and is included in coverage (100% lines). Audit-time evidence: `npm run typecheck` (exit 0), `npm run test` (77/77), `npm run test:coverage` (thresholds met), `npm run build` (exit 0), plus a real-browser `vite preview` smoke check of panel switching, shortcuts `1`–`7`, `[`/`]` cycling, legacy storage migration, the `ts` clock pause/resume lifecycle, and `localStorage` containing only `devToolbox.prefs.v1`. Current-state summary: `docs/ARCHITECTURE.md` §2.4.