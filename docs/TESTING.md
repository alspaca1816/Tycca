# Testing & Verification Architecture — DevTool Kit PWA

## 1. Testing Philosophy
Testing is an architectural invariant, not a post-implementation checklist. Every feature must prove:
1. **Functional & Edge-Case Correctness:** Pure parsing/formatting functions handle valid, empty, malformed, boundary, and adversarial inputs deterministically.
2. **Responsiveness & Safety:** Pathological regular expressions cannot freeze the UI thread, and untrusted input cannot execute scripts or corrupt DOM structure.
3. **Genuine Offline Autonomy:** A compiled production bundle (`dist/`) served over HTTP/HTTPS installs its Service Worker, precaches every asset, and operates with full functionality when network connectivity is severed.

---

## 2. Three-Level Testing Pyramid

### Level 1 — Pure Unit & Property-Based Tests (`tests/unit/`)
- **Runner:** Vitest (`environment: 'node'`) + `fast-check`.
- **Target:** `src/tools/<id>/<id>.core.ts` and `src/core/*.ts`.
- **Mandatory Coverage Matrix per Tool:**
  - **Legacy 7 Tools (`json`, `base64`, `url`, `hash`, `uuid`, `ts`, `case`):** Regression parity for all baseline inputs/errors.
  - **JWT (`jwt.test.ts`):** Valid 3-segment JWT; unsecured JWT (`alg: "none"` — three segments with empty signature, `header.payload.`); **two-segment input without trailing period (rejected as wrong segment count)**; malformed dot count; invalid Base64URL characters; corrupted JSON header/payload; missing claims; `exp`/`nbf`/`iat` formatting (past vs. future); non-numeric `exp` handling; and `fast-check` round-trip encoding tests.
  - **Regex (`regex.test.ts`):** Valid patterns, invalid syntax (`SyntaxError`), global (`g`) vs. non-global single match, multiline (`m`), dotAll (`s`), unicode (`u`), indices (`d`), capture groups (numbered & named), zero-length matches (`a*`, `^`), large inputs, and worker timeout termination (`(a+)+$` on adversarial string).
  - **Text Diff (`diff.test.ts`):** Identical texts, completely different texts, single/multi-line insertions, deletions, replacements, empty inputs (one or both), leading/trailing whitespace preservation vs. `ignoreWhitespace: true`, and large-input threshold fallback.
  - **Converter (`converter.test.ts`):** All 6 directions (`JSON->YAML`, `JSON->TOML`, `YAML->JSON`, `YAML->TOML`, `TOML->JSON`, `TOML->YAML`), nested objects, arrays, booleans, numbers, `null` handling (error/warning when targeting TOML), invalid syntax with line details, TOML date/time coercion warnings (all four `TomlDate` kinds: offset datetime, local datetime, local date, local time), TOML `BigInt` preservation tests — `parse(source, { integersAsBigInt: true })` with exact-literal output for TOML/YAML targets, exact JSON number literal + consumer-precision warning for JSON targets, boundary tests at `Number.MAX_SAFE_INTEGER`, `MAX_SAFE_INTEGER ± 1`, and signed 64-bit extremes, plus the documented default-`parse()` throw for such integers — YAML anchor/alias expansion warnings, YAML `NaN`/`Infinity` warning (explicit AST detection; `core` schema silently coerces to `null`), **dedicated unsupported-YAML-tag rejection tests (`!!js/function`, `!!python/object`, local `!CustomTag`, `!!binary` — rejected via `parseDocument()` `TAG_RESOLVE_FAILED` warnings; verified against `yaml@2.x`)**, and `fast-check` JSON/YAML/TOML round-trip invariants on safe primitives/objects.
  - **Cron (`cron.test.ts`):** Standard 5-field expressions (`*/15 * * * *`, `0 9 * * 1-5`), Extended 6-field with seconds (`30 0 12 * * *`), Quartz 6/7-field (`0 0 12 ? * MON-FRI`, `0 15 10 L * ? 2026`), invalid field counts, out-of-range values (`60` minutes, `25` hours, `32` DOM), Quartz tokens rejected in Standard 5-field mode, and day-of-week (`0` vs `7`) interpretation.
  - **SQL (`sql.test.ts`):** `mysql`, `postgresql`, `sqlite`, `tsql` dialects, nested subqueries, `JOIN`s, line (`--`) and block (`/* */`) comments, quoted string literals preserved intact, Common Table Expressions (`WITH ... AS`), indent (`2`, `4`, `tab`) and keyword case (`upper`, `lower`, `preserve`) options, and error handling matching the formatter's actual guarantees (verified against `sql-formatter@15.x`): unterminated string literals **throw** and must be caught and displayed; semantically invalid but tokenizable SQL (`SELECT FROM WHERE`) formats **without** error (documented limitation — no semantic validation); unclosed block comments format silently as operators (documented limitation).

### Level 2 — Component & Shell Integration Tests (`tests/integration/`)
- **Runner:** Vitest (`environment: 'happy-dom'`).
- **Target:** `src/main.ts`, `ToolRegistry`, `src/ui/components.ts`, and all `*.view.ts` modules.
- **What Tests Must Prove:**
  - All 13 tools mount cleanly into `<main>` without uncaught exceptions.
  - Clicking nav buttons and pressing keys `1`–`9`, `0` switches tools and updates `devToolbox.prefs.v1`.
  - Copy buttons invoke clipboard helper and trigger `#toast`; Clear buttons reset inputs and outputs.
  - Error states render `.out.err` with `role="alert"` / `aria-live="polite"`.
  - `localStorage` contains zero user input strings after running every tool.
  - **Storage migration (`NFR-SEC-03`, `tests/unit/storage.test.ts`):** legacy `devToolbox.tool` values (valid, invalid, unregistered) are migrated into a schema-validated `devToolbox.prefs.v1`; the legacy key is removed only after the new value is written; corrupt `prefs.v1` JSON resets to defaults; no tool input/output is ever persisted.
   - **PWA shell (`NFR-OFF-01`..`06`, `NFR-SEC-02`; `tests/integration/pwa-shell.test.ts`):** mocked registration callbacks verify that `onNeedRefresh` reveals the exact `[ UPDATE AVAILABLE — CLICK TO RELOAD ]` banner, that only user activation calls `updateServiceWorker(true)`, that active input is not cleared, that online/offline events update `.statusbar`, that registration is distinguished from actual offline readiness, and that unsupported or insecure contexts degrade without throwing. These are UI/integration tests, not proof of the real browser update lifecycle.
  - **Accessibility (`NFR-A11Y-01`, per-tool `*.view.test.ts` + `shell.test.ts`):** (a) every interactive control has a non-empty accessible name (`<label>` association or `aria-label`); (b) all controls are reachable and operable by keyboard; (c) the stylesheet defines visible `:focus` / `:focus-visible` styles for interactive elements; (d) navigation uses semantic `<nav>` with `<button>` elements and outputs use status/alert semantics; (e) each tool's error path renders into an ARIA live region.

### Level 3 — Browser End-to-End & Offline Verification (`tests/e2e/`)
- **Runner:** Playwright (`@playwright/test`) against `npm run build` + `npm run preview`.
- **Mandatory Offline Verification Procedure (`tests/e2e/offline.spec.ts`):**
  1. Build production bundle (`npm run build`).
  2. Start static preview server (`vite preview --port 4173 --strictPort`).
  3. Open `http://localhost:4173/` in Chromium with network enabled.
  4. Wait until `navigator.serviceWorker.ready` resolves and `navigator.serviceWorker.controller` is non-null (reloading once online if needed for initial claim).
  5. Verify `manifest.webmanifest` loads (`HTTP 200`) and all manifest icons resolve from cache.
  6. Enable offline mode (`await context.setOffline(true)`).
  7. Reload the page (`await page.reload()`) and verify the terminal shell renders with zero console/page errors.
  8. Navigate sequentially through all 13 tools (7 legacy + 6 new) and execute one representative operation on each.
  9. Assert zero outbound requests to external hosts and zero failed local asset fetches.
- **Browser-Specific Notes:** Chromium supports full Playwright `context.setOffline(true)` + Service Worker interception reliably in headless CI. Firefox/WebKit Service Worker offline behavior may differ under automation and should be documented if enabled.
- **Mandatory Service Worker Update Lifecycle Procedure (`tests/e2e/update.spec.ts`, audit addition 2026-12-07):** TC-003's update-banner integration tests use a mocked `onNeedRefresh`; actual update behavior is verified only here, against **two consecutive real production builds**:
  1. Build production bundle v1 (with a test-visible version marker, e.g. a version constant rendered in `.statusbar`) and serve via `vite preview`.
  2. Load the page, wait for `navigator.serviceWorker.ready` and a non-null `controller` (SW v1 in control), and record an in-page marker (`window.__e2e = 'v1'`).
  3. Modify the version marker source, rebuild (`npm run build`), and reload the page so the browser fetches and installs Service Worker v2 while v1 remains controlling (no `skipWaiting` under `registerType: 'prompt'`).
  4. Verify the `[ UPDATE AVAILABLE — CLICK TO RELOAD ]` banner becomes visible (waiting worker detected).
  5. Verify the application does **not** reload on its own: wait a fixed interval and assert the in-page marker (`window.__e2e`) is still `'v1'`.
  6. Click the banner's reload control, verify the page reloads, the **new** version marker is visible, `navigator.serviceWorker.controller` serves the new build, and old caches were cleaned up (`cleanupOutdatedCaches`). Restore the modified source afterwards.
- **Keyboard-only accessibility E2E (`NFR-A11Y-01`):** `workflows.spec.ts` includes a keyboard-only pass through all 13 tools (no mouse input) asserting focus visibility and operability.

---

## 3. Coverage & Regression Rules
- **Coverage Threshold Activation (audit clarification 2026-12-08):** TC-001 contains no runtime `src/` core modules (only a smoke test), so coverage thresholds are **deferred and not enforced in TC-001**. Thresholds become **mandatory from `TC-002` onward**, when `vitest.config.ts` is updated (as part of TC-002's target scope) to enable:
  - `src/tools/**/*.core.ts`: **>= 90%** line and branch coverage.
  - `src/core/**/*.ts`: **>= 85%** line coverage.
  - **Exclusions (meaningful coverage only):** bootstrap modules (`src/main.ts`) and genuinely type-only modules with no runtime code are excluded from coverage accounting (`src/core/tool-registry.ts` was type-only at `TC-001` time, but `TC-002` turned it into a runtime module — `createToolRegistry()`, `resolveShortcut()`, `cycle()`, `isFormControl()` — so it is **included** and covered, currently at 100% line coverage); `tests/unit/smoke.test.ts` (TC-001) does not count toward thresholds.

---

## 4. Exact Execution Commands

```bash
# 1. Dependency installation
npm install

# 2. Local development server (secure localhost context)
npm run dev

# 3. TypeScript static typecheck
npm run typecheck

# 4. Unit + Integration tests (Levels 1 & 2)
npm run test

# 5. Unit + Integration coverage report
npm run test:coverage

# 6. Regenerate local PWA icons (deterministic; run twice to verify byte equality)
npm run icons

# 7. Production build (generates dist/, manifest, and Workbox sw.js)
npm run build

# 8. Serve production build locally
npm run preview

# 9. End-to-End & Offline verification (Level 3)
npm run test:e2e
```