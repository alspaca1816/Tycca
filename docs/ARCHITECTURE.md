---

## Deliverable 2: `docs/ARCHITECTURE.md`

```markdown
# System Architecture — DevTool Kit PWA

## 1. Executive Summary
DevTool Kit PWA transforms an existing 335-line standalone single-file HTML utility (`dev-toolbox`) into a modular, zero-backend, offline-capable Progressive Web Application. The target architecture preserves the application's distinctive CRT phosphor-green terminal aesthetic and all seven existing tools while introducing six new developer utilities (`TOOL-01` through `TOOL-06`), Web Worker isolation for regex execution, Workbox-powered offline precaching, and a three-tier automated test suite.

---

## 2. Current Baseline Architecture (As-Is)

### 2.1 Inventory of Existing Implementation
The inspected baseline repository consists solely of a single standalone HTML file (`index.html`, 335 lines) with embedded `<style>` and `<script>` blocks:
- **Delivery & Build:** No `package.json`, no bundler, no module system, no Service Worker, and no Web App Manifest. The header displays `offline ready` and the statusbar displays `mode: offline`, which are static labels rather than enforced PWA capabilities.
- **UI & Visual System:** Retro CRT phosphor terminal (`#050705` outer background, `#0a0f0b` screen, `#3dfc8f` primary phosphor green, `#6faf87` dim text, `#1c3a2a` dark accents, `#ffb347` amber, `#ff5555` error red) with fixed CSS scanlines (`body::after`), monospace typography, left vertical navigation (`<nav id="nav">`), and a `<main>` panel container.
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

### 2.2 Identified Baseline Limitations & Defects
1. **CSS Selector Typo:** Line 18 of `index.html` contains `- { box-sizing: border-box; margin: 0; padding: 0; }` instead of `* { ... }`, leaving default `content-box` sizing active across elements.
2. **No True Offline Caching or Installability:** Opening the app over HTTP/HTTPS and reloading offline fails because no Service Worker or `manifest.webmanifest` exists.
3. **Monolithic Single-File Coupling:** All 7 tools share a single IIFE closure and flat HTML markup, making unit testing without a browser impossible and risking merge conflicts or DOM ID collisions as 6 complex tools are added.
4. **Main-Thread Execution Risk:** No Web Worker infrastructure exists to isolate catastrophic backtracking in user-supplied regular expressions (`TOOL-02`).
5. **No Automated Testing:** Zero unit, integration, or end-to-end tests exist.
6. **Keyboard Shortcut Ceiling:** Single-digit `1`–`7` shortcuts do not cover 13 tools without a defined shortcut strategy for tools 8–13.

---

## 3. Target Architecture (To-Be)

### 3.1 Architectural Principles
- **Zero Backend, Zero Runtime Network:** Every computation executes in-browser. No external CDNs, APIs, or telemetry exist.
- **Minimal Sufficient Tooling:** Retain vanilla TypeScript and the existing CRT CSS design system rather than introducing a heavy UI framework (`ADR-0001`).
- **Strict Logic/UI Separation:** Every tool is split into a pure, DOM-free core module (`*.core.ts`) and a thin terminal view module (`*.view.ts`) registered via a central `ToolRegistry` (`ADR-0003`).
- **Ephemeral Privacy by Default:** User inputs live exclusively in memory/DOM during active use and are never written to browser persistence (`ADR-0005`, `ADR-0006`).
- **Controlled Offline Lifecycle:** Workbox precaches all static assets, and Service Worker updates use explicit user-prompted activation (`registerType: 'prompt'`) so active user inputs are never lost to unexpected page reloads (`ADR-0002`).

### 3.2 System & Component Architecture Diagram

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