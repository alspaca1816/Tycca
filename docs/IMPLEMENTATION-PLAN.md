# Implementation Plan — DevTool Kit PWA

## 1. Execution Phases & Critical Path

The implementation is decomposed into **4 sequential phases** across **11 self-contained Task Cards (`TC-001` – `TC-011`)**.

### Critical Path
`TC-001` (Scaffold & Build) -> `TC-002` (Shell, Registry & Legacy 7 Tools) -> `TC-003` (PWA Manifest, Workbox SW & Update UX) -> `CP-3 Gate` -> `TC-004`..`TC-009` (6 New Core Tools) -> `TC-010` (Playwright E2E & Offline Suite) -> `TC-011` (Final Security/Docs Audit & `CP-5`).

---

## 2. Task Card Inventory & Dependency Ordering

| Phase | Task ID | Title | Dependencies | Target Scope |
| :--- | :--- | :--- | :--- | :--- |
| **Phase 1: Foundation** | `TC-001` | Project Scaffolding, Vite + TS Build & Baseline CSS Extraction | None | `package.json`, `tsconfig.json`, `vite.config.ts`, `src/styles/terminal.css`, `vitest.config.ts` |
| **Phase 1: Foundation** | `TC-002` | Application Shell, ToolRegistry & Legacy 7 Tools Migration | `TC-001` | `src/main.ts`, `src/core/*`, `src/ui/components.ts`, `src/tools/{json,base64,url,hash,uuid,ts,case}/*`, `vitest.config.ts` (activate coverage thresholds) |
| **Phase 1: Foundation** | `TC-003` | PWA Manifest, Local Icons, Workbox SW & Update Banner | `TC-002` | `vite.config.ts`, `index.html`, `public/icons/*`, `src/main.ts` |
| **Phase 2: Core Tools** | `TC-004` | `TOOL-01` — JWT Decoder (`jwt`) | `TC-002` | `src/tools/jwt/*`, `tests/unit/jwt.test.ts`, `tests/integration/jwt.view.test.ts` |
| **Phase 2: Core Tools** | `TC-005` | `TOOL-02` — Regex Tester with Web Worker Isolation (`regex`) | `TC-002` | `src/workers/regex.worker.ts`, `src/tools/regex/*`, `tests/unit/regex.test.ts`, `tests/integration/regex.view.test.ts` |
| **Phase 2: Core Tools** | `TC-006` | `TOOL-03` — Text Diff (`diff`) | `TC-002` | `src/tools/diff/*`, `tests/unit/diff.test.ts`, `tests/integration/diff.view.test.ts` |
| **Phase 2: Core Tools** | `TC-007` | `TOOL-04` — JSON / YAML / TOML Converter (`converter`) | `TC-002` | `src/tools/converter/*`, `tests/unit/converter.test.ts`, `tests/integration/converter.view.test.ts` |
| **Phase 2: Core Tools** | `TC-008` | `TOOL-05` — Cron Explainer (`cron`) | `TC-002` | `src/tools/cron/*`, `tests/unit/cron.test.ts`, `tests/integration/cron.view.test.ts` |
| **Phase 2: Core Tools** | `TC-009` | `TOOL-06` — SQL Formatter (`sql`) | `TC-002` | `src/tools/sql/*`, `tests/unit/sql.test.ts`, `tests/integration/sql.view.test.ts` |
| **Phase 3: E2E & Offline** | `TC-010` | Playwright E2E Suite & Production Offline Verification | `TC-003`..`TC-009` | `playwright.config.ts`, `tests/e2e/*.spec.ts` |
| **Phase 4: Release** | `TC-011` | Security/Privacy Audit, Documentation Sync & Release Check | `TC-010` | Final audit report, `docs/*` alignment verification |

### Shared-File Integration Strategy
- `src/main.ts` is the sole shared registration point. In `TC-002`, `src/main.ts` imports a central tool list from `src/tools/index.ts`. Each tool Task Card (`TC-004`–`TC-009`) creates its own isolated folder `src/tools/<id>/` and appends a single export entry in `src/tools/index.ts`, avoiding concurrent edits to shell logic.

---

## 3. Approval Checkpoints (`CP-0` through `CP-5`)

### `CP-0` — Baseline Confirmation
- **Required Evidence:** Verified inventory of the single-file `index.html` baseline (550 lines, 7 existing tools, CRT CSS variables, verified-correct `* { box-sizing: border-box }` universal selector, `devToolbox.tool` localStorage key, pre-existing type-only `src/core/tool-registry.ts`, absence of SW/manifest/tests). *(Red-team audit 2026-12-07: the previously documented CSS selector typo does not exist in the actual baseline.)*
- **Required Reviewers:** Staff Software Architect, Project Owner.
- **Objective Pass Conditions:** All 7 existing tools and baseline constraints are documented accurately in `docs/ARCHITECTURE.md` with zero fabricated files.
- **Failure Conditions:** Assumed frameworks, unverified file paths, or omitted baseline tools.
- **Permitted Actions After Approval:** Proceed to `CP-1` architecture finalization.

### `CP-1` — Architecture Approval
- **Required Evidence:** Completed `docs/ARCHITECTURE.md` (with 3 Mermaid diagrams) and `adr/ADR-0001` through `adr/ADR-0008`.
- **Required Reviewers:** Project Owner, Technical Lead.
- **Objective Pass Conditions:** Zero-backend and privacy rules are explicit; dependency choices (`diff`, `yaml`, `smol-toml`, `cronstrue`, `sql-formatter`) and Web Worker isolation are justified; Workbox PWA lifecycle is specified.
- **Failure Conditions:** Unjustified framework migration, runtime CDN dependency, or missing worker/privacy controls.
- **Permitted Actions After Approval:** Finalize Task Cards (`CP-2`).

### `CP-2` — Implementation-Readiness Approval
- **Required Evidence:** `AGENTS.md`, `docs/REQUIREMENTS.md` (with full traceability matrix), `docs/TESTING.md`, `docs/IMPLEMENTATION-PLAN.md`, `backlog.md`, and `task-cards/TC-001` through `TC-011`.
- **Required Reviewers:** Project Owner, Lead Architect.
- **Objective Pass Conditions:** Every requirement maps to a Task Card, objective acceptance criteria, and test file; Task Card dependencies form a valid DAG; no overlapping file conflicts.
- **Failure Conditions:** Vague acceptance criteria, missing test commands, or unmapped requirements.
- **Permitted Actions After Approval:** Authorize Kimi K3.1 Pro to begin Phase 1 (`TC-001`).

### `CP-3` — Foundation Validation Gate (Mandatory Stop Before `TC-004`..`TC-009`)
- **Required Evidence:** Passing outputs of `npm run typecheck`, `npm run test`, and `npm run build` after `TC-001`, `TC-002`, and `TC-003`; verified `dist/sw.js` and `dist/manifest.webmanifest`; demonstrated offline reload of the 7-tool shell.
- **Required Reviewers:** Project Owner / Architect Reviewer.
- **Objective Pass Conditions:** Production build succeeds cleanly; Service Worker installs and serves the shell offline; all 7 legacy tools pass regression tests; update banner displays on SW version bump.
- **Failure Conditions:** Broken legacy tool, missing precache entry, external network call, or failing Vitest runner.
- **Permitted Actions After Approval:** Authorize Phase 2 feature Task Cards (`TC-004` through `TC-009`).

### `CP-4` — Per-Feature Acceptance (Executed After Each of `TC-004`..`TC-009`)
- **Required Evidence:** Task Card completion report listing exact modified files, `npm run typecheck` pass, `npm run test` pass (including new unit + integration tests and all prior tests), and `npm run build` pass.
- **Required Reviewers:** Automated Test Runner + Independent Reviewer.
- **Objective Pass Conditions:** All acceptance criteria in the active Task Card pass; coverage on `*.core.ts` is >= 90%; zero regressions in existing tools.
- **Failure Conditions:** Failing tests, missing edge-case coverage, `innerHTML` XSS risk, or persistence of user input.
- **Permitted Actions After Approval:** Advance to the next Task Card in `docs/IMPLEMENTATION-PLAN.md`.

### `CP-5` — Release Readiness
- **Required Evidence:** Passing `npm run test:coverage`, `npm run build`, and `npm run test:e2e` (including full 13-tool offline reload test); verified security/privacy checklist (`TC-011`).
- **Required Reviewers:** Project Owner, Staff Software Architect.
- **Objective Pass Conditions:** All 11 Task Cards completed; 100% of requirements in `docs/REQUIREMENTS.md` verified; production offline test passes with zero external requests; documentation matches actual codebase.
- **Failure Conditions:** Any failing E2E/offline check, unresolved critical defect, or discrepancy between docs and implementation.
- **Permitted Actions After Approval:** Tag release and deliver completed DevTool Kit PWA.