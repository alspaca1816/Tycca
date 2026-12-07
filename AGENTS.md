# AGENTS.md — Permanent Coding Agent Instructions

## 1. Project Purpose
**DevTool Kit PWA** is a 100% client-side, offline-first Progressive Web Application providing essential developer utilities in a retro CRT phosphor-green terminal interface. Every tool executes strictly inside the user's browser with zero backend servers, zero external runtime network requests, and ephemeral in-memory input handling.

## 2. Technology Stack
- **Language:** TypeScript (strict mode, ES2022 target) + vanilla DOM APIs (no React/Vue/Angular/Svelte).
- **Build & Bundler:** Vite (`vite`) with `vite-plugin-pwa` (Workbox `generateSW`).
- **Styling:** Vanilla CSS preserving the existing CRT terminal design system (`src/styles/terminal.css`).
- **Runtime Libraries (locally bundled via npm, zero runtime CDNs):**
  - `diff` (`jsdiff`) — Text Diff (`TOOL-03`).
  - `yaml` (`eemeli/yaml`) — YAML parsing and serialization (`TOOL-04`).
  - `smol-toml` — TOML v1.0.0 parsing and serialization (`TOOL-04`).
  - `cronstrue` — Human-readable cron descriptions (`TOOL-05`).
  - `sql-formatter` — Multi-dialect SQL formatting (`TOOL-06`).
  - Native Web APIs (`TextEncoder`/`TextDecoder`, `crypto.subtle`, `crypto.randomUUID`, `RegExp`, `JSON`, Web Workers) — Existing 7 tools + `TOOL-01` (JWT Decoder) + `TOOL-02` (Regex Tester worker).
- **Testing:**
  - Unit & Integration: Vitest (`vitest`) + `happy-dom` + `fast-check`.
  - E2E & Offline Verification: Playwright (`@playwright/test`) against `vite build` + `vite preview`.

## 3. Non-Negotiable Architectural & Security Constraints
1. **Zero Backend Operations:** Never create server endpoints, proxy APIs, remote databases, authentication flows, or external `fetch()` calls.
2. **Zero External Runtime Assets:** All fonts, icons, styles, scripts, and workers must be bundled locally. No `<script src="http...">`, `<link href="http...">`, or external CDN URLs.
3. **Ephemeral Input Privacy:** Never persist user inputs or tool outputs (especially JWTs, SQL queries, regex patterns, diff texts, or config payloads) to `localStorage`, `sessionStorage`, `IndexedDB`, `CacheStorage`, or cookies. Never `console.log()` user inputs.
4. **Allowed Storage Scope:** Only non-sensitive UI preferences (currently active tool ID and default formatter options) may be stored under `localStorage` key `devToolbox.prefs.v1`.
5. **XSS Prevention:** Never inject raw user input into `innerHTML`. Always use `textContent` or programmatic DOM element creation (`document.createElement`).
6. **Safe Parsing:** YAML parsing must use safe core schema (`schema: 'core'`) with custom tags disabled. SQL Formatter must never execute SQL. JWT Decoder must never verify signatures with secrets or imply authenticity.
7. **Worker Isolation:** Regex execution (`TOOL-02`) must run inside a dedicated Web Worker with a hard timeout (`worker.terminate()`) to prevent ReDoS UI freezes.
8. **Preserve Existing Tools:** The 7 existing baseline tools (`json`, `base64`, `url`, `hash`, `uuid`, `ts`, `case`) must retain all existing behavior and keyboard shortcuts (`1`–`7`).

## 4. Directory & Naming Conventions
```text
project-root/
├── index.html                  # App shell entry point (CSP meta tag, manifest link)
├── package.json                # Dependencies and npm scripts
├── tsconfig.json               # Strict TypeScript configuration
├── vite.config.ts              # Vite + vite-plugin-pwa configuration
├── playwright.config.ts        # Playwright E2E + offline test config
├── public/
│   └── icons/                  # Local PWA icons (192x192, 512x512, maskable, favicon.svg)
├── src/
│   ├── main.ts                 # Bootstrap, shell mount, SW registration & update banner
│   ├── styles/
│   │   └── terminal.css        # Preserved CRT phosphor-green terminal stylesheet
│   ├── core/
│   │   ├── tool-registry.ts    # ToolDefinition interface & central registry
│   │   ├── storage.ts          # Safe UI preferences helper (devToolbox.prefs.v1)
│   │   └── clipboard.ts        # Clipboard API + fallback + toast notification
│   ├── ui/
│   │   └── components.ts       # Shared terminal UI builders (header, out, copy, clear, banner)
│   ├── workers/
│   │   └── regex.worker.ts     # Isolated regex execution worker
│   └── tools/
│       ├── <tool-id>/
│       │   ├── <tool-id>.core.ts   # Pure, DOM-free logic, validation, types
│       │   └── <tool-id>.view.ts   # DOM view & event handlers implementing ToolDefinition
├── tests/
│   ├── unit/                   # Level 1 pure logic & fast-check property tests (*.test.ts)
│   ├── integration/            # Level 2 DOM shell & tool mounting tests (*.test.ts)
│   └── e2e/                    # Level 3 Playwright workflow & offline tests (*.spec.ts)
├── docs/                       # ARCHITECTURE.md, IMPLEMENTATION_PLAN.md, TESTING.md, REQUIREMENTS.md
├── adr/                        # Architecture Decision Records (ADR-0001 through ADR-0008)
├── task-cards/                 # Implementation assignments (TC-001 through TC-011)
└── backlog.md                  # Deferred future tool proposals