# TC-001: Project Scaffolding, Vite + TypeScript Build Setup, and Baseline CSS Extraction

- **Task ID:** `TC-001`
- **Title:** Project Scaffolding, Vite + TypeScript Build Setup, and Baseline CSS Extraction
- **Priority:** P0 (Blocker)
- **Status:** Implemented (independently audited 2026-12-07 — PASS)
- **Dependencies:** None
- **Related Requirements:** `FR-LEG-02`, `NFR-OFF-02`, `NFR-TST-01`
- **Related ADRs:** `ADR-0001`, `ADR-0004`, `ADR-0008`

> **Red-team audit note (2026-12-07):** the previously documented baseline CSS selector typo (`- { box-sizing: ... }`) does not exist in the actual `index.html` — line 18 already contains the correct `* { ... }` universal selector. This task therefore *extracts and preserves* the verified stylesheet rather than fixing it. Title and criteria adjusted accordingly; no requirement was weakened (`FR-LEG-02` reframed as preservation & verification). Coverage thresholds are deferred to `TC-002` (see `docs/TESTING.md` §3).

## 1. Objective
Initialize the modular TypeScript + Vite build and Vitest test infrastructure for DevTool Kit PWA, install the audited offline runtime and dev dependencies, and extract the baseline stylesheet (`src/styles/terminal.css`) with its verified `* { box-sizing: border-box; margin: 0; padding: 0; }` universal selector preserved verbatim.

## 2. Context
Currently, the repository consists of the baseline `index.html` file (550 lines), the pre-existing type-only module `src/core/tool-registry.ts`, and documentation — with no `package.json`, no module bundler, no TypeScript configuration, and no test runner. The baseline stylesheet is correct as-is: line 18 of `index.html` contains `* { box-sizing: border-box; margin: 0; padding: 0; }` (the previously documented `- { ... }` typo was found not to exist during the 2026-12-07 red-team audit). Per `ADR-0001` and `ADR-0004`, we use Vite + strict TypeScript + Vitest + `fast-check` with zero UI framework and zero external runtime CDN dependencies.

## 3. Target Areas
- `package.json` (create)
- `tsconfig.json` (create)
- `vite.config.ts` (create)
- `vitest.config.ts` (create)
- `src/styles/terminal.css` (extract from baseline `index.html` `<style>` verbatim — the verified `*` universal selector requires no fix)
- `index.html` (update to reference `/src/main.ts` and `/src/styles/terminal.css`)
- `tests/unit/smoke.test.ts` (create initial Vitest verification test)

## 4. Constraints
- Do NOT introduce React, Vue, Svelte, Tailwind, or any external CSS/JS CDN links.
- Install only the approved packages from `ADR-0004`:
  - Runtime: `diff`, `yaml`, `smol-toml`, `cronstrue`, `sql-formatter`
  - Dev: `typescript`, `vite`, `vite-plugin-pwa`, `vitest`, `happy-dom`, `@vitest/coverage-v8`, `fast-check`, `@playwright/test`
- Preserve all CSS custom properties (`--bg`, `--screen`, `--phos`, `--phos-dim`, `--phos-dark`, `--amber`, `--red`, `--line`), scanline overlay, terminal layout rules, and the `* { box-sizing: border-box; margin: 0; padding: 0; }` universal selector verbatim.
- Do NOT enable coverage thresholds in this task (no runtime core modules exist yet; thresholds activate in `TC-002` per `docs/TESTING.md` §3).
- Do NOT implement the 6 new tools in this task.

## 5. Acceptance Criteria
1. `npm install` completes cleanly and creates `package-lock.json`.
2. `npm run typecheck` (`tsc --noEmit`) exits with code `0`.
3. `npm run build` produces `dist/index.html` and bundled local assets in `dist/assets/` with zero external `http://` or `https://` asset URLs.
4. `src/styles/terminal.css` contains `* { box-sizing: border-box; margin: 0; padding: 0; }` (preserved from the verified baseline) and preserves all baseline CRT variables and styles.
5. `npm run test` executes Vitest and passes `tests/unit/smoke.test.ts`.

## 6. Tests
- Create `tests/unit/smoke.test.ts` verifying that `terminal.css` preserves `* { box-sizing: border-box` and that all approved runtime packages (`diff`, `yaml`, `smol-toml`, `cronstrue`, `sql-formatter`) resolve cleanly via ESM imports.
- Run:
  - `npm run typecheck`
  - `npm run test`
  - `npm run build`
- Provide exact command exit codes and `dist/` file listing as evidence.

## 7. Out of Scope
- Implementing `ToolRegistry` or migrating the 7 legacy tools (`TC-002`).
- Configuring Workbox Service Worker or PWA icons (`TC-003`).
- Implementing `TOOL-01` through `TOOL-06` (`TC-004`–`TC-009`).

## 8. Deliverables
- Created `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `src/styles/terminal.css`, `tests/unit/smoke.test.ts`, and updated `index.html`.
- Passing output logs for `npm run typecheck`, `npm run test`, and `npm run build`.