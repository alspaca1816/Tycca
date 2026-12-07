# TC-010: Playwright End-to-End Suite & Production Offline Verification

- **Task ID:** `TC-010`
- **Title:** Playwright End-to-End Suite & Production Offline Verification
- **Priority:** P1
- **Status:** Ready (after `TC-003` through `TC-009`)
- **Dependencies:** `TC-003`, `TC-004`, `TC-005`, `TC-006`, `TC-007`, `TC-008`, `TC-009`
- **Related Requirements:** `NFR-OFF-01`, `NFR-OFF-02`, `NFR-OFF-03`, `NFR-OFF-04`, `NFR-OFF-05`, `NFR-TST-01`, `NFR-A11Y-01`
- **Related ADRs:** `ADR-0002`, `ADR-0008`

## 1. Objective
Implement the Level 3 Playwright end-to-end test suite (`tests/e2e/`) running against the compiled production bundle (`npm run build` + `vite preview`) to verify full user workflows across all 13 tools, PWA manifest/Service Worker installation, genuine offline reload execution, and Service Worker update handling.

## 2. Context
Per `ADR-0008` and `docs/TESTING.md`, offline verification must execute against a real production build (`dist/`) served over HTTP on `localhost`, not `vite dev`. Playwright must verify that after initial caching, disabling network access (`context.setOffline(true)`) and reloading the page allows navigating to and executing every tool with zero external network calls.

## 3. Target Areas
- `playwright.config.ts` (create — configures `webServer` running `npm run preview -- --port 4173 --strictPort`)
- `package.json` (ensure `"test:e2e": "playwright test"` script is configured)
- `tests/e2e/workflows.spec.ts` (create — online E2E tests for all 13 tools, copy/clear controls, invalid input errors, responsive mobile viewport `375x812`, privacy storage check, and a **keyboard-only accessibility pass** per `NFR-A11Y-01` — navigate all 13 tools using only the keyboard, asserting focus visibility and operability)
- `tests/e2e/offline.spec.ts` (create — builds production bundle, verifies SW installation & controller claim, toggles `context.setOffline(true)`, reloads page, executes representative operations across all 13 tools, asserts zero external requests)
- `tests/e2e/update.spec.ts` (create — **real Service Worker update lifecycle verification against two consecutive production builds**, per `ADR-0002` / `ADR-0008` and `docs/TESTING.md` §2 Level 3)

## 4. Constraints
- Tests must run against `dist/` via `vite preview`, not `vite dev`.
- Do not mock or bypass the Service Worker in `offline.spec.ts`; test real Workbox Cache Storage serving.
- Do not mock the Service Worker in `update.spec.ts`; the update scenario must use two **real consecutive production builds** (the test harness may modify a version-marker source constant before rebuilding, and must restore it afterwards).
- Document any browser-specific limitations (e.g., Chromium headless SW support) in `tests/e2e/README.md` or test comments.

## 5. Acceptance Criteria
1. `npm run build && npm run test:e2e` executes and passes all tests in `workflows.spec.ts`, `offline.spec.ts`, and `update.spec.ts`.
2. `offline.spec.ts` proves:
   - Service Worker reaches `activated` state and claims the page (`navigator.serviceWorker.controller !== null`).
   - After `context.setOffline(true)` and `page.reload()`, the app shell loads cleanly.
   - All 13 tools (`json`, `base64`, `url`, `hash`, `uuid`, `ts`, `case`, `jwt`, `regex`, `diff`, `converter`, `cron`, `sql`) navigate and produce expected output offline.
   - Zero network requests target external hosts (`!= localhost`).
3. Responsive viewport test (`375x812`) confirms navigation wraps cleanly without horizontal overflow.
4. `update.spec.ts` proves the real Service Worker update lifecycle (per `docs/TESTING.md` §2 Level 3 and `ADR-0008`):
   - After loading production build v1, Service Worker v1 reaches `activated` state and controls the page.
   - After a rebuild with a changed version marker and a page reload, the `[ UPDATE AVAILABLE — CLICK TO RELOAD ]` banner appears (waiting worker detected).
   - The application does **not** reload on its own: an in-page marker set before the update (e.g. `window.__e2e = 'v1'`) is still present after a fixed wait.
   - Clicking the banner reloads the page: the new version marker is visible, the new Service Worker controls the page, and outdated caches are cleaned up.
5. Keyboard-only navigation pass (`NFR-A11Y-01`): all 13 tools reachable and operable via keyboard with visible focus indicators.

## 6. Tests
- Run `npm run build && npm run test:e2e`.
- Provide full Playwright test execution output as evidence.

## 7. Out of Scope
- Deploying to external hosting platforms or modifying tool business logic unless a genuine bug is uncovered by E2E tests.

## 8. Deliverables
- `playwright.config.ts`, `tests/e2e/workflows.spec.ts`, `tests/e2e/offline.spec.ts`, and passing E2E/offline test execution logs.