# ADR-0001: Zero-Framework TypeScript Architecture with Vite Build Tooling

- **Status:** Accepted
- **Date:** 2026-12-07
- **Audit correction:** 2026-12-07 (baseline line count corrected; fabricated CSS-typo implementation step removed — see Context and Implementation Implications)

## Context
The existing `dev-toolbox` repository consists of a 550-line `index.html` file written in vanilla HTML, CSS, and JavaScript with a custom retro CRT terminal UI and seven working developer tools, plus a pre-existing type-only `src/core/tool-registry.ts` module. We need to add six complex tools (`JWT Decoder`, `Regex Tester` with Web Worker isolation, `Text Diff`, `JSON/YAML/TOML Converter`, `Cron Explainer`, and `SQL Formatter`), local npm libraries, Workbox Service Worker precaching, and automated unit/integration/E2E testing.

## Problem
How should we structure the frontend codebase and build pipeline so that 13 tools, local npm dependencies, and a Web Worker are modular, type-safe, and offline-bundled without rewriting the existing terminal UI or introducing unnecessary framework complexity?

## Decision
Adopt **Vite (`vite`) + strict TypeScript (`ES2022`) + Vanilla DOM Modules** while retaining the existing CRT CSS design system (`src/styles/terminal.css`) and avoiding any UI framework (React, Vue, Svelte, or Angular).

## Alternatives Considered
1. **Keep unbundled single-file `index.html` with inline `<script>`:** Rejected because bundling pure-ESM npm packages (`yaml`, `smol-toml`, `cronstrue`, `sql-formatter`, `diff`), compiling a dedicated Web Worker (`regex.worker.ts`), generating a Workbox precache manifest, and running Vitest unit tests are brittle and unmaintainable without a module bundler.
2. **Migrate to React or Vue + Tailwind CSS:** Rejected because it violates existing project preservation constraints, requires rewriting seven already-working tools, increases bundle weight, and replaces a bespoke CRT terminal aesthetic that requires zero component-library overhead.

## Consequences
- **Positive:** Fast sub-second HMR in development; deterministic, content-hashed production bundles in `dist/`; native Web Worker bundling (`new URL(..., import.meta.url)`); zero runtime framework overhead; existing CSS classes and DOM patterns remain directly reusable.
- **Negative:** Complex dynamic views (such as side-by-side diff tables and regex capture-group tables) must be constructed via explicit DOM helper functions (`src/ui/components.ts`) rather than declarative JSX templates.

## Risks
- Accidental `innerHTML` usage in vanilla DOM code could introduce XSS vulnerabilities when rendering untrusted user inputs. Mitigated by enforcing `textContent` / programmatic DOM creation in `AGENTS.md` and code review.

## Implementation Implications
- Create `package.json`, `tsconfig.json`, and `vite.config.ts`.
- Extract `src/styles/terminal.css` verbatim from the baseline `<style>` block, preserving the verified `* { box-sizing: border-box; margin: 0; padding: 0; }` universal selector (the previously documented `- { ... }` selector typo was found not to exist in the actual baseline during the 2026-12-07 red-team audit and requires no fix).
- Wrap all 7 legacy tools into `src/tools/<id>/` modules with zero behavioral regressions.

## References
- `docs/ARCHITECTURE.md` Sections 2, 3, and 4
- `task-cards/TC-001-project-scaffolding-and-build-setup.md`