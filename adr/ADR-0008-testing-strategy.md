# ADR-0008: Three-Level Testing Pyramid with Property-Based and Offline Production Verification

- **Status:** Accepted
- **Date:** 2026-12-07

## Context
The existing single-file codebase has zero automated tests. Adding 6 parsing/formatting tools, legacy tool migrations, a Web Worker, and Service Worker offline caching creates high risk of silent edge-case bugs (e.g., lossy YAML/TOML conversions, ReDoS hangs, or broken offline asset caching).

## Problem
What testing architecture and tooling will verify pure tool correctness, UI integration, and true offline production behavior without requiring external network dependencies during test runs?

## Decision
Establish a **three-level automated testing architecture**:
1. **Level 1 — Unit & Property-Based Tests (`Vitest` + `fast-check`):**
   - Test every `src/tools/<id>/<id>.core.ts` module in isolation (pure Node environment, zero DOM).
   - Use `fast-check` to verify structural invariants (e.g., JSON <-> YAML <-> TOML round-trips on safe data types, Base64/URL round-trips, regex zero-length match termination).
2. **Level 2 — DOM Integration Tests (`Vitest` + `happy-dom`):**
   - Mount the application shell and each tool view, verifying `ToolRegistry` routing, `1`–`9`/`0` keyboard shortcuts, copy/clear controls, error banners, and legacy tool parity.
3. **Level 3 — Browser E2E & Offline Production Verification (`Playwright`):**
   - Run against `npm run build` + `npm run preview` (`http://localhost:4173`).
   - Programmatically wait for `navigator.serviceWorker.ready` and controller claim, toggle `context.setOffline(true)`, reload the page, navigate through all 13 tools, execute representative operations, assert zero failed external requests, and test Service Worker update banner activation.
   - **Service Worker update lifecycle (audit addition, 2026-12-08):** because TC-003's update-banner integration tests use a mocked `onNeedRefresh`, actual update behavior is verified only at this level, against **two consecutive real production builds**: (1) build v1 and serve; (2) load page and establish Service Worker control; (3) rebuild with a changed version marker; (4) reload the page and verify the update notification appears; (5) verify the application does **not** reload without user approval (e.g. an in-page marker set before the update remains present); (6) verify the user-triggered reload activates the new version (new marker visible, controller updated). Specified as `tests/e2e/update.spec.ts` in TC-010.

## Alternatives Considered
1. **Jest + Puppeteer:** Rejected because Vitest shares Vite's exact TypeScript/ESM/Worker resolution pipeline with zero duplicate config, and Playwright provides built-in `context.setOffline(true)` and multi-browser Service Worker inspection APIs.
2. **Testing only against `vite dev` server:** Rejected because `vite dev` serves unbundled modules on demand and does not exercise Workbox precaching or production bundle integrity.

## Consequences
- **Positive:** High confidence in parser edge cases, UI responsiveness, and genuine offline capability before release.
- **Negative:** Playwright requires local Chromium browser binaries installed in the test environment.

## Risks
- Service Worker registration timing in headless browsers can be flaky if tests proceed before `navigator.serviceWorker.controller` is attached. Mitigated by awaiting `navigator.serviceWorker.ready` and reloading once online before toggling `setOffline(true)`.

## Implementation Implications
- Configure `vitest` and `@playwright/test` in `TC-001` and `TC-010`, and require passing unit/integration tests on every tool Task Card (`TC-004`–`TC-009`).

## References
- `docs/TESTING.md`
- `task-cards/TC-001-project-scaffolding-and-build-setup.md`, `task-cards/TC-010-e2e-and-offline-verification.md`