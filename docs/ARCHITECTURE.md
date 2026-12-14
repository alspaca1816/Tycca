# System Architecture — DevTool Kit PWA

> **Red-team audit note (2026-12-08):** This document previously ended mid-diagram at Section 3.2 with Sections 4–8 missing entirely. It has been restored from the eight accepted ADRs, `docs/REQUIREMENTS.md`, and the task cards. Baseline facts (file size, CSS state, repository inventory) were re-verified against the actual repository; the previously documented "CSS selector typo" was found not to exist and has been removed. No new architecture decisions were invented in this restoration; every restored section cites its governing ADR. Unresolved gaps are explicitly marked **[DECISION REQUIRED]**.

## 1. Executive Summary
DevTool Kit PWA transforms an existing 550-line standalone single-file HTML utility (`dev-toolbox`) into a modular, zero-backend, offline-capable Progressive Web Application. The target architecture preserves the application's distinctive CRT phosphor-green terminal aesthetic and all seven existing tools while introducing six new developer utilities (`TOOL-01` through `TOOL-06`), Web Worker isolation for regex execution, Workbox-powered offline precaching, and a three-tier automated test suite.

*(Baseline line count corrected from the previously documented "335 lines" — the actual `index.html` is 550 lines, verified directly against the repository during the red-team audit.)*

---

## 2. Current Baseline Architecture (As-Is)

### 2.1 Inventory of Existing Implementation
The inspected baseline consists of a standalone HTML file (`index.html`, **550 lines**) with embedded `<style>` and `<script>` blocks, plus one additional repository file (see 2.3):

- **Delivery & Build:** No `package.json`, no bundler, no module system, no Service Worker, and no Web App Manifest. The header displays `no network required` and the statusbar displays `mode: offline`, which are static labels rather than enforced PWA capabilities.
- **UI & Visual System:** Retro CRT phosphor terminal (`#050705` outer background, `#0a0f0b` screen, `#3dfc8f` primary phosphor green, `#6faf87` dim text, `#1c3a2a` dark accents, `#ffb347` amber, `#ff5555` error red) with fixed CSS scanlines (`body::after`), monospace typography, left vertical navigation (`<nav id="nav">`), and a `<main>` panel container. A `#toast` element provides click-to-copy feedback, and `copyText()` implements a `navigator.clipboard` + `execCommand('copy')` fallback chain.
- **Existing Tools (7 total, registered in `TOOL_META` array):**
  1. `json` (`{}`) — Format (`JSON.stringify(..., null, 2)`), minify (`JSON.stringify(...)`), validate, and character-position error context snippet.
  2. `base64` (`b64`) — Unicode-safe Base64 encode/decode via `TextEncoder`/`TextDecoder` + `btoa`/`atob`.
  3. `url` (`url`) — `encodeURIComponent` / `decodeURIComponent` (normalizing `+` to `%20`).
  4. `hash` (`sha`) — `crypto.subtle.digest` hex digest generator (`SHA-256`, `SHA-1`, `SHA-384`, `SHA-512`).
  5. `uuid` (`uid`) — RFC 4122 v4 generator via `crypto.randomUUID()` with `crypto.getRandomValues()` fallback (1 or 5 UUIDs, click-to-copy).
  6. `ts` (`time`) — Live 1-second UTC/Unix clock (`#tsNow`) and auto-detecting Unix seconds/milliseconds or date-string converter.
  7. `case` (`Aa`) — Live multi-format string case converter (`camelCase`, `PascalCase`, `snake_case`, `kebab-case`, `CONSTANT_CASE`, `Title Case`, `UPPER CASE`, `lower case`).
- **State & Storage:** Ephemeral DOM input values; `localStorage.getItem("devToolbox.tool")` stores only the active tool slug.
- **Keyboard Navigation:** Global `keydown` listener maps keys `1`–`7` to switch tools when focus is outside `INPUT`, `TEXTAREA`, and `SELECT`.
- **Baseline CSS state (verified):** The baseline stylesheet is correct. Line 18 of `index.html` contains the proper universal selector `* { box-sizing: border-box; margin: 0; padding: 0; }`. The previously documented "typo" (`- { ... }` instead of `* { ... }`) does not exist in the actual baseline and was a fabrication in earlier documentation. Extraction into `src/styles/terminal.css` (TC-001) must preserve this rule verbatim.

### 2.2 Identified Baseline Limitations
*(Re-verified during the red-team audit; the fabricated CSS-selector defect has been removed and verified real limitations added.)*
1. **No True Offline Caching or Installability:** Opening the app over HTTP/HTTPS and reloading offline fails because no Service Worker or `manifest.webmanifest` exists.
2. **Monolithic Single-File Coupling:** All 7 tools share a single IIFE closure and flat HTML markup, making unit testing without a browser impossible and risking merge conflicts or DOM ID collisions as 6 complex tools are added.
3. **`innerHTML` Usage in the Baseline:** The baseline writes `nav` buttons, UUID-list resets, and case-grid items via `innerHTML` (with statically defined strings only, so not currently exploitable). This pattern is prohibited in the migrated codebase (`ADR-0006`) — all new views must use `textContent` / `document.createElement`.
4. **Main-Thread Execution Risk:** No Web Worker infrastructure exists to isolate catastrophic backtracking in user-supplied regular expressions (`TOOL-02`).
5. **No Automated Testing:** Zero unit, integration, or end-to-end tests exist.
6. **Keyboard Shortcut Ceiling:** Single-digit `1`–`7` shortcuts do not cover 13 tools without a defined shortcut strategy for tools 8–13 (target strategy: `ADR-0003`, Section 5).
7. **Inline Data-URI Favicon:** The baseline embeds the favicon as a `data:` SVG URI in `<head>`; the target replaces it with a locally bundled icon set (Section 7).

### 2.3 Repository State at Initial Red-Team Audit (2026-12-07, pre-`TC-001` — Historical Snapshot)

> **Read this as history, not as the current repository.** The following inventory was captured during the initial architecture audit, *before* `TC-001` and `TC-002` were implemented. It is preserved for traceability. See §2.4 for the current state of the repository.

At that audit time, the repository working tree was clean with a single initial commit containing:
- `index.html` — the 550-line baseline described above.
- `src/core/tool-registry.ts` — a **pre-existing, type-only TypeScript module** (17 lines) that already defined `ToolCategory`, `ToolContext` (with `copy` and `setStatusHint`), and the `ToolDefinition` interface (including an optional `mount()` cleanup return). It was not referenced by `index.html` and played no runtime role in the baseline. **TC-002 extended this contract into the runtime registry** described in §2.4, and reconciled its `shortcutKey` doc-comment with `ADR-0003`'s ratified strategy (`Alt+1`..`Alt+3` and `[` / `]` cycling) — see Section 5.
- **TC-001 artifacts are not yet present in this repository** (no `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `src/styles/terminal.css`, or `tests/` exist at audit time). All target-state descriptions below describe the architecture to be built, not current contents.

### 2.4 Current Implementation State (after `TC-001`, `TC-002`, and `TC-003`)

Section 2.3 above is a historical snapshot and no longer describes the repository. `TC-001` and `TC-002` were independently audited on 2026-12-07; `TC-003` was implemented and verified on 2026-12-08.

- **`TC-001` (implemented, verified):** `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `src/styles/terminal.css` (extracted from the baseline `<style>` block with the verified `*` universal selector and all CRT tokens preserved), and `tests/unit/smoke.test.ts` all exist and pass.
- **`TC-002` (implemented, verified):** `src/main.ts` (shell bootstrap exposing `mountApp()` with mount isolation, tool switching, and keyboard routing), `src/core/tool-registry.ts` (now a full runtime module: the `ToolDefinition` contract plus `createToolRegistry()` with duplicate-id/shortcut validation, `resolveShortcut()` covering `'1'`..`'9'`, `'0'`, `'alt+1'`..`'alt+3'`, `cycle()`, and the `isFormControl()` input-focus guard), `src/core/storage.ts` (`devToolbox.prefs.v1` schema validation, unknown-key/invalid-value dropping, corrupt-JSON reset, and `devToolbox.tool` migration per `NFR-SEC-03`), `src/core/clipboard.ts`, `src/ui/components.ts` (safe `createElement`/`textContent` builders), `src/tools/index.ts`, and seven `<tool-id>/<tool-id>.{core,view}.ts` pairs for `json`, `base64`, `url`, `hash`, `uuid`, `ts`, `case`.
- **`TC-003` (implemented, verified 2026-12-08):** `vite.config.ts` configures `vite-plugin-pwa` with Workbox `generateSW`, `registerType: 'prompt'`, `navigateFallback: '/index.html'`, and `cleanupOutdatedCaches: true`; `scripts/generate-icons.mjs` deterministically generates the local 192×192, 512×512, and maskable 512×512 PNG icons plus `favicon.svg`; `index.html` embeds the strict CSP, theme color, and local icon links; and `src/ui/pwa.ts` + `src/main.ts` provide the user-gated update banner plus distinct network, support, registration, and offline-readiness status.
- **`index.html`** is now the minimal Vite entry point (`<div id="app">` + module script); the static panel markup and inline IIFE were replaced by the registry-driven shell during `TC-002` (this file change accompanied `TC-002` even though its Target Areas listed it under `TC-001`; see the `TC-002` implementation note).
- **Tests:** `tests/unit/smoke.test.ts`, `tests/unit/legacy-tools.test.ts`, `tests/unit/storage.test.ts`, `tests/integration/shell.test.ts`, and `tests/integration/pwa-shell.test.ts` — 86 tests, all passing; coverage thresholds (`src/tools/**/*.core.ts` ≥ 90% line/branch, `src/core/**/*.ts` ≥ 85% line) are active in `vitest.config.ts` and met.
- **Verification at audit time:** `npm run typecheck`, `npm run test`, `npm run test:coverage`, and `npm run build` all pass; a real-browser check of the production build via `vite preview` confirmed CSS-level panel hiding, shortcuts `1`–`7`, `[`/`]` cycling, the legacy storage migration, the paused/resumed `ts` live clock, and that `localStorage` holds only `devToolbox.prefs.v1`. The `TC-003` verification additionally confirmed 10 unique Workbox precache entries, CSP/console cleanliness in Chromium, icon reproducibility, and the `cached` / `offline ready` status transition.
- **Not yet present (by design, upcoming tasks):** the six new tools `TOOL-01`..`TOOL-06` (`TC-004`–`TC-009`); Playwright E2E, full offline operation, and the two-build update lifecycle (`TC-010`).

---

## 3. Target Architecture (To-Be)

### 3.1 Architectural Principles
- **Zero Backend, Zero Runtime Network:** Every computation executes in-browser. No external CDNs, APIs, or telemetry exist.
- **Minimal Sufficient Tooling:** Retain vanilla TypeScript and the existing CRT CSS design system rather than introducing a heavy UI framework (`ADR-0001`).
- **Strict Logic/UI Separation:** Every tool is split into a pure, DOM-free core module (`*.core.ts`) and a thin terminal view module (`*.view.ts`) registered via a central `ToolRegistry` (`ADR-0003`).
- **Ephemeral Privacy by Default:** User inputs live exclusively in memory/DOM during active use and are never written to browser persistence (`ADR-0005`, `ADR-0006`).
- **Controlled Offline Lifecycle:** Workbox precaches all static assets, and Service Worker updates use explicit user-prompted activation (`registerType: 'prompt'`) so active user inputs are never lost to unexpected page reloads (`ADR-0002`).

### 3.2 System & Component Architecture Diagram (Diagram 1 of 3)

```mermaid
flowchart TB
    subgraph Browser["Client Browser (100% Offline-Capable)"]
        subgraph Shell["Application Shell (src/main.ts + index.html)"]
            Chrome["Terminal Chrome & Update Banner"]
            Nav["Navigation Sidebar & Keyboard Router (1-9, 0)"]
            Registry["ToolRegistry (src/core/tool-registry.ts)"]
            SharedUI["Shared UI Kit (src/ui/components.ts)"]
            Prefs["UI Prefs Store (localStorage: devToolbox.prefs.v1)"]
        end

        subgraph LegacyTools["Preserved Legacy Tools (7)"]
            T_Legacy["json | base64 | url | hash | uuid | ts | case"]
        end

        subgraph NewTools["New Core Tools (TOOL-01..TOOL-06)"]
            T01["TOOL-01: jwt (Native Base64URL + JSON)"]
            T02["TOOL-02: regex (UI + Timeout Controller)"]
            T03["TOOL-03: diff (jsdiff)"]
            T04["TOOL-04: converter (yaml + smol-toml)"]
            T05["TOOL-05: cron (Validator + cronstrue)"]
            T06["TOOL-06: sql (sql-formatter)"]
        end

        subgraph WorkerLayer["Isolated Execution Thread"]
            RegexWorker["Web Worker: src/workers/regex.worker.ts"]
        end

        subgraph PWALayer["PWA & Offline Layer"]
            SW["Workbox Service Worker (sw.js)"]
            Cache["Cache Storage (Precached App Shell + Bundles)"]
            Manifest["manifest.webmanifest + Local Icons"]
        end
    end

    Chrome --> Nav
    Nav --> Registry
    Registry --> LegacyTools
    Registry --> NewTools
    LegacyTools --> SharedUI
    NewTools --> SharedUI
    Nav <--> Prefs
    T02 <-->|"postMessage / terminate()"| RegexWorker
    SW <--> Cache
    Shell -.->|"Controlled Update Prompt"| SW
```

### 3.3 Tool Execution & Worker Data Flow Diagram (Diagram 2 of 3)

```mermaid
flowchart LR
    UserInput["User Input (pattern, flags, test text)"] --> View["regex.view.ts (debounce 120ms)"]
    View -->|"requestId, pattern, flags, text, maxMatches"| Controller["Timeout Watchdog Controller (1500ms default)"]
    Controller -->|"postMessage"| Worker["regex.worker.ts (isolated thread)"]
    Worker --> Compile["new RegExp(pattern, flags)"]
    Compile -->|"SyntaxError"| Worker
    Compile --> MatchLoop["Safe match loop (zero-length advance)"]
    MatchLoop -->|"results within deadline"| Controller
    Controller --> Render["DOM rendering: matches, indices, groups, highlights (textContent / createElement only)"]
    Watchdog["setTimeout watchdog"] -->|"deadline exceeded"| Terminate["worker.terminate() + .out.err timeout message"]
    Terminate --> FreshWorker["Lazily respawn worker on next run"]
```

### 3.4 PWA Update Lifecycle Diagram (Diagram 3 of 3)

```mermaid
sequenceDiagram
    participant Page as App Shell (page)
    participant SWReg as Service Worker Registration
    participant SW1 as Service Worker v1
    participant SW2 as Service Worker v2 (waiting)
    Note over Page,SW1: Initial load (online, secure context)
    Page->>SW1: register + install
    SW1->>SW1: precache all build assets
    SW1->>Page: activate & claim controller
    Note over Page,SW2: New build deployed / rebuilt
    Page->>SWReg: periodic update check (or reload)
    SWReg->>SW2: install (precache new hashed assets)
    SW2--xSW1: no skipWaiting (registerType: 'prompt')
    SW1->>Page: onNeedRefresh fires
    Page->>Page: display [ UPDATE AVAILABLE — CLICK TO RELOAD ] banner
    Note over Page: page does NOT reload without user approval (in-memory inputs preserved)
    User->>Page: user clicks banner
    Page->>SW2: updateServiceWorker(true) → skipWaiting
    SW2->>SW1: activate, cleanupOutdatedCaches purges old caches
    Page->>Page: page reload → new version controls
```

---

## 4. Module & Tool Architecture (per `ADR-0001`, `ADR-0003`, `ADR-0004`)

### 4.1 Directory & Module Layering
The application shell, pure tool logic, DOM views, workers, and PWA assets are separated into isolated modules (full tree in `AGENTS.md` §4):
- `src/main.ts` — sole bootstrap: shell mount, tool registration, SW registration & update banner.
- `src/core/` — framework-free shared services: `tool-registry.ts` (the `ToolDefinition` contract plus the runtime `createToolRegistry()` implementation — extended in `TC-002` from the pre-audit type-only declarations; see §2.4), `storage.ts` (the only `localStorage` access point), `clipboard.ts` (copy + `#toast`).
- `src/ui/components.ts` — safe terminal UI builders (header, output, copy, clear, banner).
- `src/tools/<id>/<id>.core.ts` — pure, DOM-free, browser-storage-free computation returning discriminated results (`{ ok: true, ... } | { ok: false, error }`).
- `src/tools/<id>/<id>.view.ts` — DOM view implementing `ToolDefinition` and delegating all computation to the core module (or a worker).
- `src/workers/regex.worker.ts` — the only Web Worker (regex isolation, `ADR-0007`).

### 4.2 ToolDefinition Contract
`src/core/tool-registry.ts` declares the ratified contract — `id`, `badge`, `navLabel`, `title`, `subtitle`, `description`, `category`, optional `shortcutKey`, and `mount(container, ctx)` returning `void | (() => void)` (a cleanup callback, used e.g. to clear the `ts` tool's 1-second interval on tool switch) — and, since `TC-002`, supplies the runtime registry built on that contract. `ToolContext` provides `copy()` and `setStatusHint()`. All 13 target tools implement this single contract (the 7 legacy tools are registered today; the 6 new tools register per `TC-004`–`TC-009`); adding a tool requires creating `src/tools/<new>/` and appending one entry to `src/tools/index.ts` with its explicit `shortcutKey`.

### 4.3 Dependency Policy
Native browser APIs are used wherever sufficient (JWT decode, regex, JSON, crypto); the five audited runtime libraries (`diff`, `yaml`, `smol-toml`, `cronstrue`, `sql-formatter`) are locally bundled pure-ESM packages selected in `ADR-0004`. No other runtime packages are permitted. Library behavior is verified by tests, not assumed — notably: `yaml`'s `schema: 'core'` does **not** by itself reject unknown tags (see 6.2), and `smol-toml` requires `integersAsBigInt: true` to parse 64-bit integers beyond `Number.MAX_SAFE_INTEGER` (see TC-007).

---

## 5. ToolRegistry & Navigation (per `ADR-0003`)

- `src/main.ts` registers all 13 `ToolDefinition` objects in a single declarative array (`src/tools/index.ts`), dynamically generating navigation buttons, panel containers, and keyboard shortcut mappings.
- **Keyboard shortcuts (13 tools):** `1`–`9` map to tools 1–9 (`json`…`regex`), `0` maps to tool 10 (`diff`), `Alt+1`/`Alt+2`/`Alt+3` map to tools 11–13 (`converter`, `cron`, `sql`), and `[` / `]` cycle previous/next. Legacy keys `1`–`7` keep their exact baseline tool mapping (verified against `TOOL_META` order). Shortcuts apply only when focus is outside `INPUT`, `TEXTAREA`, and `SELECT`.
- **Resolved item (closed by `TC-002`, verified 2026-12-07):** the pre-existing `tool-registry.ts` doc-comment previously suggested "Alt+letter or click for all" for tools beyond the top 10. The `TC-002` implementation updated the comment to match `ADR-0003` exactly (`'1'`..`'9'`, `'0'` for tools 1–10; `'alt+1'`..`'alt+3'` for tools 11–13; `[` / `]` cycling handled by the shell, not stored on a tool definition), and `tests/integration/shell.test.ts` verifies the corresponding `resolveShortcut()` behavior. No open discrepancy remains.
- Errors thrown inside one tool's `mount()` are isolated by a shell boundary wrapper so a single broken tool cannot take down the shell.

---

## 6. Security & Isolation Architecture

### 6.1 Regex Worker Isolation (per `ADR-0007`)
All user-supplied regex compilation and matching executes in a dedicated module Web Worker (`src/workers/regex.worker.ts`) under a main-thread watchdog (default `1500ms`). On timeout the main thread calls `worker.terminate()` — the only reliable browser mechanism to abort a blocked execution thread — displays an actionable error, and lazily respawns a fresh worker. Inside the worker, zero-length matches advance `lastIndex` by one code point (`u` flag) or UTF-16 unit to prevent infinite loops. Stale `requestId` responses from superseded requests are ignored; live evaluation is debounced (`120ms`).

### 6.2 Client-Side Security Model (per `ADR-0006`)
1. **Strict CSP** embedded in `index.html`: `default-src 'self'`, `script-src 'self'`, `worker-src 'self'`, `connect-src 'self'`, `img-src 'self' data:`, `object-src 'none'`, `form-action 'none'`.
2. **XSS-safe DOM rendering:** `innerHTML` is prohibited with any user-derived data; all views construct DOM via `createElement` / `textContent`. (The baseline's own static-content `innerHTML` uses are not carried forward.)
3. **Safe YAML parsing — verified mechanism (red-team audit, `yaml@2.x`):** `schema: 'core'` alone does **not** reject unknown/custom tags — it silently drops them (e.g. `!!js/function "…"` resolves to the plain string, `!!python/object/apply:os.system ["…"]` resolves to the plain args array) and only emits non-fatal `TAG_RESOLVE_FAILED` warnings on `doc.warnings`. The converter must therefore parse via `parseDocument(source, { schema: 'core' })` and **reject the input whenever any `TAG_RESOLVE_FAILED` warning is present**, surfacing a controlled error (tag name and line/column only; never echoing values). Additionally, `.nan` / `.inf` scalars silently resolve to `null` under the core schema, so explicit AST inspection (exported `Scalar` nodes) is required to emit the `FR-CNV-03` precision warnings. `__proto__` / `constructor` keys are stripped during object normalization.
4. **Trust-boundary banners:** TOOL-01 (JWT: "decoding does not verify signatures; payloads are Base64URL-encoded, not encrypted") and TOOL-06 (SQL: "formatting does not validate semantics or execute queries").
5. **Ephemeral privacy:** no tool input or output is ever written to `localStorage`, `sessionStorage`, `IndexedDB`, cookies, `CacheStorage`, or `console.log` (Section 8).

---

## 7. PWA & Offline Strategy (per `ADR-0002`)

- **Precaching:** `vite-plugin-pwa` with Workbox `generateSW` precaches all build outputs (`index.html`, JS chunks — including the `regex.worker-*.js` production chunk introduced by TC-005 — CSS, `manifest.webmanifest`, and local icons) under content-hashed filenames.
- **Offline navigation:** `navigateFallback: '/index.html'` so reloads and direct visits work offline.
- **Cache invalidation:** `cleanupOutdatedCaches: true` purges outdated Workbox caches on activation.
- **Controlled updates:** `registerType: 'prompt'`; no automatic `skipWaiting()`. A waiting worker triggers the in-app `[ UPDATE AVAILABLE — CLICK TO RELOAD ]` banner; the user controls the reload (see Diagram 3.4). The full lifecycle — including "no reload without user approval" and "user-triggered reload activates the new version" — is verified against two consecutive real production builds by the Playwright update scenario in TC-010.
- **Secure context requirement:** Service Workers require `https://` or `http://localhost`; opening `dist/index.html` via `file://` cannot register a Service Worker.
- **Icons:** 192×192, 512×512, and maskable 512×512 PNGs are generated locally by a reproducible, dependency-free script (`scripts/generate-icons.mjs`, `npm run icons`), replacing the baseline's inline data-URI favicon.
- **Status indicators:** `.statusbar` distinguishes the browser's network state (`online` / `offline`) from the Service Worker lifecycle (`registering` → `registered` → `cached`) and shows `offline ready` only after the Service Worker is active or a controlled page is already serving from cache. Capability, secure-context, and registration failures are surfaced without throwing.
- **Development-only registration status limitation (2026-12-13):** With `devOptions.enabled: false`, the development virtual registration module does not trigger `onRegisteredSW` or `onRegisterError`, so the status indicator can remain at `registering` during `vite dev`. This behavior is development-only and non-throwing; production registration and status reporting were independently verified for TC-003, and the development status behavior does not indicate a production Service Worker failure. No production runtime workaround is required.
- **Deployment scope:** **Root deployment (`/`) is the only supported deployment target, confirmed by the Project Owner for `TC-003`.** `start_url: "/"`, `navigateFallback: '/index.html'`, and the CSP assume serving from the domain root. Subpath deployment (e.g. `https://host/dev-toolbox/`) is out of current scope; supporting it would require a new requirement and base-aware `vite.config.ts` (`base`), manifest `start_url: './'`, and a relative navigation fallback.

---

## 8. State, Persistence & Privacy (per `ADR-0005`)

- **Ephemeral in-memory input state:** all tool inputs, outputs, parsed structures, and diff buffers live only in memory and active DOM controls; closing or reloading the tab discards them permanently.
- **Allowlisted UI preferences only:** the single `localStorage` key `devToolbox.prefs.v1` holds a JSON object restricted to `activeTool`, `sqlDialect`, `sqlIndent`, `cronDialect`, `diffView`. All `localStorage` access is centralized in `src/core/storage.ts` and wrapped in `try/catch` (private-browsing contexts).
- **Legacy key migration (implemented in TC-002):** on first read, a pre-existing `devToolbox.tool` value is validated against the registered tool IDs, written into `devToolbox.prefs.v1` (invalid or unregistered legacy values fall back to the default tool `json`), and the legacy key is removed only after the new value is successfully written. A corrupt `devToolbox.prefs.v1` is reset to defaults.
- **Prohibited storage mechanisms:** `sessionStorage`, `IndexedDB`, cookies, and storing user content in `CacheStorage`. No input history, auto-restore, or persistence of tool inputs/outputs may be added.