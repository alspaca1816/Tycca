# Requirements & Traceability Specification — DevTool Kit PWA

## 1. Functional Requirements

### 1.1 Preserved Legacy Tools (`FR-LEG`)
- **`FR-LEG-01` (Existing Tool Preservation):** All seven baseline tools (`json`, `base64`, `url`, `hash`, `uuid`, `ts`, `case`) must remain available in navigation, retain their core behavior, and preserve keyboard shortcuts `1` through `7`.
- **`FR-LEG-02` (Baseline CSS Box-Sizing Fix):** Correct the baseline selector typo (`- { box-sizing: border-box; }` -> `* { box-sizing: border-box; }`) without altering visual layout proportions.

### 1.2 `TOOL-01` — JWT Decoder (`FR-JWT`)
- **`FR-JWT-01`:** Decode three-segment (`header.payload.signature`) and two-segment (`alg: "none"`) JWT strings into formatted JSON header, formatted JSON payload, and raw signature segment.
- **`FR-JWT-02`:** Extract and display standard registered claims (`iss`, `sub`, `aud`, `exp`, `nbf`, `iat`, `jti`) when present, rendering `exp`, `nbf`, and `iat` as human-readable UTC ISO-8601 timestamps, local timestamps, and relative expiration status (`Valid` vs. `Expired`).
- **`FR-JWT-03`:** Display descriptive error feedback for empty input, wrong segment count, invalid Base64URL encoding, or malformed JSON in header/payload.
- **`FR-JWT-04`:** Display a permanent, prominent security notice stating that decoding does **not** verify the token signature or authenticity, and that JWT payloads are Base64URL-encoded rather than encrypted. Do not include secret-key or signature-verification inputs.

### 1.3 `TOOL-02` — Regex Tester (`FR-REX`)
- **`FR-REX-01`:** Provide pattern input, test string input, and toggles for JavaScript `RegExp` flags (`g`, `i`, `m`, `s`, `u`, `y`, `d`).
- **`FR-REX-02`:** Display total match count, match start/end positions (indices), highlighted matches within the test text, and numbered/named capture groups per match.
- **`FR-REX-03`:** Handle zero-length/empty matches without infinite loops, display clear syntax error messages for invalid regular expressions, and warn/cap DOM rendering cleanly on large inputs.
- **`FR-REX-04`:** Execute regex matching inside an isolated Web Worker with a configurable timeout (`1500ms` default) that terminates runaway backtracking (`worker.terminate()`) and keeps the main UI responsive.

### 1.4 `TOOL-03` — Text Diff (`FR-DIF`)
- **`FR-DIF-01`:** Provide two independent text inputs (`Original` and `Modified`) and identify line-level and intra-line differences.
- **`FR-DIF-02`:** Support switching between **Side-by-Side** comparison (default on desktop) and **Unified** comparison, clearly distinguishing additions (`+`), removals (`-`), and unchanged lines with summary counts.
- **`FR-DIF-03`:** Preserve meaningful whitespace by default and provide an optional **Whitespace-insensitive** comparison toggle.
- **`FR-DIF-04`:** Handle large inputs gracefully by displaying a size notice and falling back to line-level diffing when thresholds (`> 5,000` lines or `> 200,000` chars) are exceeded.

### 1.5 `TOOL-04` — JSON / YAML / TOML Converter (`FR-CNV`)
- **`FR-CNV-01`:** Support bidirectional syntax validation and conversion across all six directions between `JSON`, `YAML`, and `TOML`.
- **`FR-CNV-02`:** Display clear syntax/line error feedback for invalid input, provide copy-to-clipboard and local file download (`output.<ext>`), and use safe YAML parsing (`schema: 'core'`, no custom tag execution).
- **`FR-CNV-03`:** Detect and display explicit non-blocking warnings whenever format conversion alters data representation or precision:
  - TOML dates/times converted to ISO strings in JSON/YAML.
  - TOML 64-bit integers outside JavaScript safe integer bounds (`|n| > Number.MAX_SAFE_INTEGER`).
  - YAML anchors/aliases (expanded to duplicated values), non-string keys, or `NaN`/`Infinity` scalars.
  - Reject or warn explicitly when converting structures unsupported by target syntax (e.g., `null` values or non-object root values targeting TOML).

### 1.6 `TOOL-05` — Cron Explainer (`FR-CRN`)
- **`FR-CRN-01`:** Provide cron expression input, explicit dialect selector (`Standard 5-Field POSIX/Vixie`, `Extended 6-Field with Seconds`, and `Quartz 6/7-Field`), human-readable schedule description, and clickable syntax examples.
- **`FR-CRN-02`:** Validate field counts, numeric ranges, step/range syntax, and dialect-specific tokens (`?`, `L`, `W`, `#` permitted only in `Quartz`), reporting specific field errors on invalid expressions.
- **`FR-CRN-03`:** Display an explicit notice stating that cron evaluation depends on the target scheduler's dialect, timezone, and day-of-month/day-of-week semantics.

### 1.7 `TOOL-06` — SQL Formatter (`FR-SQL`)
- **`FR-SQL-01`:** Format SQL statements with selectable dialects (`MySQL`, `PostgreSQL`, `SQLite`, `SQL Server / T-SQL`), indentation (`2 spaces`, `4 spaces`, `Tabs`), keyword capitalization (`UPPER`, `lower`, `preserve`), and Copy/Clear controls.
- **`FR-SQL-02`:** Surface parse/lex errors cleanly and display a permanent notice stating that formatting SQL does not validate schema correctness or execute queries, and requires no database connection.

---

## 2. Non-Functional, Offline, Security & Accessibility Requirements

- **`NFR-OFF-01` (Zero Backend):** Zero backend servers, APIs, databases, or external network fetches during runtime.
- **`NFR-OFF-02` (Local Asset Bundling):** All scripts, workers, stylesheets, icons, and fonts must be bundled locally with zero external CDN URLs.
- **`NFR-OFF-03` (Installable PWA):** Provide a valid `manifest.webmanifest` (`name`, `short_name`, `start_url`, `display: "standalone"`, `background_color`, `theme_color`, `192x192` & `512x512` icons) and active Service Worker.
- **`NFR-OFF-04` (Offline Operation):** After initial online visit and precaching, reloading the application with network disabled must load the app shell and run all 13 tools without network errors.
- **`NFR-OFF-05` (Controlled Update Lifecycle):** Service Worker updates must clean up outdated caches and notify the user via an in-app reload prompt without wiping active inputs mid-session.
- **`NFR-SEC-01` (Ephemeral Privacy):** Tool inputs/outputs must never be written to `localStorage`, `sessionStorage`, `IndexedDB`, cookies, or console logs. Only non-sensitive UI preferences may use `devToolbox.prefs.v1`.
- **`NFR-SEC-02` (XSS & CSP Hardening):** Enforce strict CSP in `index.html` and forbid `innerHTML` with user-supplied data.
- **`NFR-A11Y-01` (Keyboard & Semantic Accessibility):** All navigation items, form inputs, toggles, and action buttons must be keyboard-accessible with visible focus indicators, associated `<label>` / `aria-label` attributes, and ARIA live regions (`role="status"` / `aria-live="polite"`) for error/status updates.
- **`NFR-TST-01` (Automated Verification):** Every tool must have dedicated Level 1 unit tests and Level 2 integration tests, plus Level 3 Playwright E2E and offline verification.

---

## 3. Traceability Matrix

| Requirement ID | Task Card | Key Acceptance Criteria Summary | Verification Method & Test File |
| :--- | :--- | :--- | :--- |
| `FR-LEG-02`, `NFR-OFF-02` | `TC-001` | Vite builds `dist/` with zero external URLs; `* { box-sizing: border-box }` fixed; Vitest runs. | `npm run build`, `npm run test` (`tests/unit/smoke.test.ts`) |
| `FR-LEG-01`, `NFR-SEC-01`, `NFR-A11Y-01` | `TC-002` | All 7 legacy tools work identically; keys `1`–`7` switch tools; `devToolbox.prefs.v1` stores prefs only. | `tests/unit/legacy-*.test.ts`, `tests/integration/shell.test.ts` |
| `NFR-OFF-01`..`05`, `NFR-SEC-02` | `TC-003` | `manifest.webmanifest` + icons + Workbox SW precache all assets; update banner triggers reload; CSP active. | `npm run build`, `tests/e2e/offline.spec.ts` |
| `FR-JWT-01`..`04`, `NFR-SEC-01` | `TC-004` | Decodes header/payload/sig, formats `exp`/`nbf`/`iat`, shows unverified warning, never persists tokens. | `tests/unit/jwt.test.ts`, `tests/integration/jwt.view.test.ts` |
| `FR-REX-01`..`04` | `TC-005` | Flags, highlights, indices, groups work; empty matches advance safely; ReDoS terminates in worker within timeout. | `tests/unit/regex.test.ts`, `tests/integration/regex.view.test.ts` |
| `FR-DIF-01`..`04` | `TC-006` | Side-by-side & unified diffs, whitespace toggle, counts, large-input guard work without HTML injection. | `tests/unit/diff.test.ts`, `tests/integration/diff.view.test.ts` |
| `FR-CNV-01`..`03` | `TC-007` | All 6 JSON/YAML/TOML conversions succeed; lossy TOML date/bigint & YAML alias warnings appear; safe YAML schema. | `tests/unit/converter.test.ts`, `tests/integration/converter.view.test.ts` |
| `FR-CRN-01`..`03` | `TC-008` | Explicit 5-field, 6-field, and Quartz dialects validate field counts/tokens and output human descriptions. | `tests/unit/cron.test.ts`, `tests/integration/cron.view.test.ts` |
| `FR-SQL-01`..`02` | `TC-009` | MySQL, PostgreSQL, SQLite, T-SQL format with indent/case options; non-execution banner displayed. | `tests/unit/sql.test.ts`, `tests/integration/sql.view.test.ts` |
| `NFR-OFF-04`, `NFR-TST-01` | `TC-010` | Playwright builds, serves, caches online, disables network, reloads, and runs all 13 tools offline. | `npm run test:e2e` (`tests/e2e/*.spec.ts`) |
| `NFR-SEC-01`..`02`, `NFR-TST-01` | `TC-011` | Full test suite + coverage pass; zero `innerHTML`/storage leaks; docs match actual files. | `npm run test:coverage && npm run build && npm run test:e2e` |