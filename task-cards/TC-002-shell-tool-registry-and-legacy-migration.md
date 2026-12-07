# TC-002: Application Shell, ToolRegistry, Shared UI Kit, and Legacy 7 Tools Migration

- **Task ID:** `TC-002`
- **Title:** Application Shell, ToolRegistry, Shared UI Kit, and Legacy 7 Tools Migration
- **Priority:** P0 (Blocker)
- **Status:** Ready (after `TC-001`)
- **Dependencies:** `TC-001`
- **Related Requirements:** `FR-LEG-01`, `NFR-SEC-01`, `NFR-SEC-02`, `NFR-A11Y-01`
- **Related ADRs:** `ADR-0001`, `ADR-0003`, `ADR-0005`, `ADR-0006`

## 1. Objective
Implement the modular application shell (`src/main.ts`), `ToolRegistry` (`src/core/tool-registry.ts`), UI preferences persistence helper (`src/core/storage.ts`), shared terminal UI components (`src/ui/components.ts`), and migrate all seven existing baseline tools (`json`, `base64`, `url`, `hash`, `uuid`, `ts`, `case`) into isolated `*.core.ts` and `*.view.ts` modules with full unit and integration regression tests.

## 2. Context
The baseline `index.html` implements 7 tools inside a single IIFE (`TOOL_META`) with `localStorage.getItem("devToolbox.tool")` and keyboard shortcuts `1`–`7`. Per `ADR-0003` and `ADR-0005`, we must preserve 100% of existing tool functionality and shortcuts `1`–`7` while migrating `devToolbox.tool` to `devToolbox.prefs.v1` and isolating pure tool logic (`*.core.ts`) from DOM rendering (`*.view.ts`).

## 3. Target Areas
- `src/core/tool-registry.ts` (create)
- `src/core/storage.ts` (create — manages `devToolbox.prefs.v1` and migrates legacy `devToolbox.tool`)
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
- `tests/unit/legacy-tools.test.ts` (create)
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
3. Active tool ID persists in `localStorage` under `devToolbox.prefs.v1` and migrates any existing `devToolbox.tool` key.
4. All 7 legacy tools pass unit tests for normal, empty, and invalid inputs (including JSON error position snippet, Unicode Base64, URL `+` decoding, SHA-256 hex digest, UUID v4 format, Unix s/ms auto-detection, and all 8 casing conversions).
5. Zero `innerHTML` assignments with user input exist in `src/`.

## 6. Tests
- `tests/unit/legacy-tools.test.ts`: Unit tests covering `json.core.ts`, `base64.core.ts`, `url.core.ts`, `hash.core.ts`, `uuid.core.ts`, `ts.core.ts`, and `case.core.ts`.
- `tests/integration/shell.test.ts`: `happy-dom` tests verifying tool navigation clicks, `1`–`7` keyboard shortcuts, copy toast feedback, and `devToolbox.prefs.v1` persistence without storing inputs.
- Run: `npm run typecheck && npm run test && npm run build`.

## 7. Out of Scope
- Service Worker and Web App Manifest (`TC-003`).
- New core tools `TOOL-01` through `TOOL-06` (`TC-004`–`TC-009`).

## 8. Deliverables
- Modular shell, registry, storage, UI kit, and all 7 migrated legacy tool modules.
- Passing Level 1 and Level 2 test suites with execution evidence.