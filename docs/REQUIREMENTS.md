# Requirements & Traceability Specification — DevTool Kit PWA

## 1. Functional Requirements

### 1.1 Preserved Legacy Tools (`FR-LEG`)
- **`FR-LEG-01` (Existing Tool Preservation):** All seven baseline tools (`json`, `base64`, `url`, `hash`, `uuid`, `ts`, `case`) must remain available in navigation, retain their core behavior, and preserve keyboard shortcuts `1` through `7`.
- **`FR-LEG-02` (Baseline CSS Preservation & Verification):** The extracted `src/styles/terminal.css` must preserve the baseline's verified universal selector rule (`* { box-sizing: border-box; margin: 0; padding: 0; }` — see `index.html` line 18) and all CRT design tokens (`--bg`, `--screen`, `--phos`, `--phos-dim`, `--phos-dark`, `--amber`, `--red`, `--line`) verbatim, without altering visual layout proportions. *(Red-team audit 2026-12-08: the previously documented baseline selector typo (`- { box-sizing: ... }`) does not exist in the actual repository; this requirement was reframed from a "fix" into a preservation + regression-verification requirement to keep the requirement ID stable.)*

### 1.2 `TOOL-01` — JWT Decoder (`FR-JWT`)
- **`FR-JWT-01` (Decoding Scope):** Decode JWS compact-serialized JWT strings — always three dot-separated Base64URL segments (`header.payload.signature`) — into formatted JSON header, formatted JSON payload, and the raw signature segment. Unsecured JWTs (JWS `alg: "none"`, RFC 7519 §6) are likewise three-segment strings whose signature segment is **empty** (`header.payload.` with trailing period) and must decode with an explicit empty-signature warning. A two-segment string without the trailing period (`header.payload`) is **not** valid JWS compact serialization and must be rejected as malformed under `FR-JWT-03`. Decoding never verifies signatures and never establishes token authenticity (see `FR-JWT-04`).
- **`FR-JWT-02`:** Extract and display standard registered claims (`iss`, `sub`, `aud`, `exp`, `nbf`, `iat`, `jti`) when present, rendering `exp`, `nbf`, and `iat` as human-readable UTC ISO-8601 timestamps, local timestamps, and relative expiration status (`Valid` vs. `Expired`).
- **`FR-JWT-03`:** Display descriptive error feedback for empty input, wrong segment count (including two-segment inputs lacking the trailing period of an unsecured JWT), invalid Base64URL encoding, or malformed JSON in header/payload.
- **`FR-JWT-04`:** Display a permanent, prominent security notice stating that decoding does **not** verify the token signature, does **not** establish token authenticity or integrity, and that JWT payloads are Base64URL-encoded rather than encrypted. Do not include secret-key or signature-verification inputs.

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
- **`FR-CNV-02`:** Display clear syntax/line error feedback for invalid input, provide copy-to-clipboard and local file download (`output.<ext>`), and use safe YAML parsing: `schema: 'core'` **plus explicit rejection of unresolved tags** (reject input whenever `parseDocument()` reports a `TAG_RESOLVE_FAILED` warning — the schema setting alone does not reject unknown tags; verified against `yaml@2.9.x`, see `ADR-0006`). Error messages must be controlled and must not echo input payload values into logs.
- **`FR-CNV-03`:** Detect and display explicit non-blocking warnings whenever format conversion alters data representation or precision:
  - TOML dates/times converted to ISO strings in JSON/YAML (serialized explicitly via `TomlDate` kind-aware formatting, not accidental `Date` coercion).
  - TOML 64-bit integers outside JavaScript safe integer bounds (`|n| > Number.MAX_SAFE_INTEGER`): values must be preserved **losslessly** (parsed with `integersAsBigInt: true`); conversion targets that cannot guarantee consumer-side precision (JSON parsed by JavaScript) must emit an explicit precision warning. (Default `smol-toml` `parse()` throws on such integers — see `ADR-0004`.)
  - YAML integers parsed via `intAsBigInt` when exact round-trip fidelity matters; YAML anchors/aliases (expanded to duplicated values), non-string keys, or `NaN`/`Infinity` scalars (which the `core` schema silently coerces to `null` — detection requires explicit AST inspection; see `ADR-0006`).
  - Reject or warn explicitly when converting structures unsupported by target syntax (e.g., `null` values or non-object root values targeting TOML).

### 1.6 `TOOL-05` — Cron Explainer (`FR-CRN`)
- **`FR-CRN-01`:** Provide cron expression input, explicit dialect selector (`Standard 5-Field POSIX/Vixie`, `Extended 6-Field with Seconds`, and `Quartz 6/7-Field`), human-readable schedule description, and clickable syntax examples.
- **`FR-CRN-02`:** Validate field counts, numeric ranges, step/range syntax, and dialect-specific tokens (`?`, `L`, `W`, `#` permitted only in `Quartz`), reporting specific field errors on invalid expressions.
- **`FR-CRN-03`:** Display an explicit notice stating that cron evaluation depends on the target scheduler's dialect, timezone, and day-of-month/day-of-week semantics.

### 1.7 `TOOL-06` — SQL Formatter (`FR-SQL`)
- **`FR-SQL-01`:** Format SQL statements with selectable dialects (`MySQL`, `PostgreSQL`, `SQLite`, `SQL Server / T-SQL`), indentation (`2 spaces`, `4 spaces`, `Tabs`), keyword capitalization (`UPPER`, `lower`, `preserve`), and Copy/Clear controls.
- **`FR-SQL-02`:** Surface **formatter-detected** errors cleanly — `sql-formatter` throws only on tokenization/parser-level errors (e.g., unterminated string literals); semantically invalid but tokenizable SQL (e.g., `SELECT FROM WHERE`) is still formatted and must not be reported as an error. Display a permanent notice stating that formatting SQL does not validate schema or semantic correctness or execute queries, and requires no database connection. (Verified against `sql-formatter@15.x`; see TC-009.)

---

## 2. Non-Functional, Offline, Security & Accessibility Requirements

- **`NFR-OFF-01` (Zero Backend):** Zero backend servers, APIs, databases, or external network fetches during runtime.
- **`NFR-OFF-02` (Local Asset Bundling):** All scripts, workers, stylesheets, icons, and fonts must be bundled locally with zero external CDN URLs.
- **`NFR-OFF-03` (Installable PWA):** Provide a valid `manifest.webmanifest` (`name`, `short_name`, `start_url`, `display: "standalone"`, `background_color`, `theme_color`, `192x192` & `512x512` icons) and active Service Worker.
- **`NFR-OFF-04` (Offline Operation):** After initial online visit and precaching, reloading the application with network disabled must load the app shell and run all 13 tools without network errors.
- **`NFR-OFF-05` (Controlled Update Lifecycle):** Service Worker updates must clean up outdated caches and notify the user via an in-app reload prompt without wiping active inputs mid-session. The actual update lifecycle (notification, no auto-reload, user-triggered activation) is verified against two consecutive real production builds (TC-010, `tests/e2e/update.spec.ts`).
- **`NFR-OFF-06` (Deployment Scope — Root, audit addition 2026-12-08):** The only supported deployment target is the domain root (`/`): `start_url: "/"`, `navigateFallback: '/index.html'`, and the CSP assume root serving (see `ADR-0002`). Subpath deployment is out of scope; adding it requires a new requirement and base-aware manifest, navigation, and asset paths. *(Recommended scope pending explicit Project Owner confirmation — all deployment-relevant documents consistently assume root deployment.)*
- **`NFR-SEC-01` (Ephemeral Privacy):** Tool inputs/outputs must never be written to `localStorage`, `sessionStorage`, `IndexedDB`, cookies, or console logs. Only non-sensitive UI preferences may use `devToolbox.prefs.v1`.
- **`NFR-SEC-02` (XSS & CSP Hardening):** Enforce strict CSP in `index.html` and forbid `innerHTML` with user-supplied data.
- **`NFR-SEC-03` (Legacy Storage Migration, audit addition 2026-12-08):** On first read, an existing `localStorage` key `devToolbox.tool` (baseline) must be migrated into `devToolbox.prefs.v1` as follows: (a) the legacy value is validated against registered tool IDs — an unregistered or invalid value falls back to the default tool (`json`); (b) the legacy key is removed **only after** `devToolbox.prefs.v1` has been successfully written; (c) `devToolbox.prefs.v1` is schema-validated on every read (unknown keys and invalid values dropped; corrupt JSON reset to defaults); (d) no tool input or output is ever persisted during migration or normal operation. (See `ADR-0005` and `TC-002`.)
- **`NFR-A11Y-01` (Keyboard & Semantic Accessibility, testable criteria added 2026-12-08):** All navigation items, form inputs, toggles, and action buttons must be keyboard-accessible with visible focus indicators, associated `<label>` / `aria-label` attributes, appropriate semantic roles, and ARIA live regions (`role="status"` / `role="alert"` / `aria-live="polite"`) for error/status updates. Explicit, testable criteria:
  - **(a) Labels:** every interactive control has a programmatically associated `<label>` or `aria-label` (verified by integration tests asserting non-empty accessible names).
  - **(b) Keyboard navigation:** every control is reachable and operable by keyboard alone; digit shortcuts `1`–`9`, `0`, `Alt+1`..`Alt+3`, and `[` / `]` cycling work when focus is outside `INPUT`/`TEXTAREA`/`SELECT` (verified by Level 2 integration tests and a Level 3 keyboard-only E2E navigation pass).
  - **(c) Visible focus indicators:** all interactive elements render a visible focus style on `:focus-visible` / `:focus` (verified by CSS presence tests and E2E focus assertions).
  - **(d) Semantic roles:** navigation uses `<nav>` with buttons; outputs use status/alert semantics rather than unlabelled `<div>`s (verified by integration tests on mounted views).
  - **(e) ARIA live regions:** tool error outputs and status updates are announced via `aria-live="polite"` / `role="alert"` regions (verified by integration tests on each tool's error path).
- **`NFR-TST-01` (Automated Verification):** Every tool must have dedicated Level 1 unit tests and Level 2 integration tests, plus Level 3 Playwright E2E and offline verification. Coverage thresholds become mandatory once runtime core modules exist — from `TC-002` onward, not in `TC-001` (see `docs/TESTING.md` §3).

---

## 3. Traceability Matrix

| Requirement ID | Task Card | Key Acceptance Criteria Summary | Verification Method & Test File |
| :--- | :--- | :--- | :--- |
| `FR-LEG-02`, `NFR-OFF-02` | `TC-001` | Vite builds `dist/` with zero external URLs; verified baseline `* { box-sizing: border-box }` rule preserved in `src/styles/terminal.css`; Vitest runs. | `npm run build`, `npm run test` (`tests/unit/smoke.test.ts`) |
| `FR-LEG-01`, `NFR-SEC-01`, `NFR-SEC-03`, `NFR-A11Y-01` | `TC-002` | All 7 legacy tools work identically; keys `1`–`7` switch tools; `devToolbox.prefs.v1` stores prefs only; legacy `devToolbox.tool` migrated & removed; a11y criteria (labels, keyboard, focus, roles, live regions) met. | `tests/unit/legacy-tools.test.ts`, `tests/unit/storage.test.ts`, `tests/integration/shell.test.ts` |
| `NFR-OFF-01`..`06`, `NFR-SEC-02` | `TC-003` | `manifest.webmanifest` + locally generated icons + Workbox SW precache all assets (incl. worker chunks); update banner triggers reload; CSP active; root deployment scope. | `npm run build`, `tests/e2e/offline.spec.ts`, `tests/e2e/update.spec.ts` |
| `FR-JWT-01`..`04`, `NFR-SEC-01` | `TC-004` | Decodes 3-segment header/payload/signature (incl. unsecured `alg: none` with empty signature `header.payload.`), rejects 2-segment inputs; formats `exp`/`nbf`/`iat`; shows unverified warning; never persists tokens. | `tests/unit/jwt.test.ts`, `tests/integration/jwt.view.test.ts` |
| `FR-REX-01`..`04` | `TC-005` | Flags, highlights, indices, groups work; empty matches advance safely; ReDoS terminates in worker within timeout. | `tests/unit/regex.test.ts`, `tests/integration/regex.view.test.ts` |
| `FR-DIF-01`..`04` | `TC-006` | Side-by-side & unified diffs, whitespace toggle, counts, large-input guard work without HTML injection. | `tests/unit/diff.test.ts`, `tests/integration/diff.view.test.ts` |
| `FR-CNV-01`..`03` | `TC-007` | All 6 JSON/YAML/TOML conversions succeed; unsafe YAML tags rejected via `TAG_RESOLVE_FAILED`; big TOML ints preserved losslessly (BigInt) with precision warnings; TOML date & YAML alias warnings appear. | `tests/unit/converter.test.ts`, `tests/integration/converter.view.test.ts` |
| `FR-CRN-01`..`03` | `TC-008` | Explicit 5-field, 6-field, and Quartz dialects validate field counts/tokens and output human descriptions. | `tests/unit/cron.test.ts`, `tests/integration/cron.view.test.ts` |
| `FR-SQL-01`..`02` | `TC-009` | MySQL, PostgreSQL, SQLite, T-SQL format with indent/case options; formatter-detected (tokenization) errors surfaced; non-validation banner displayed. | `tests/unit/sql.test.ts`, `tests/integration/sql.view.test.ts` |
| `NFR-OFF-04`, `NFR-OFF-05`, `NFR-TST-01`, `NFR-A11Y-01` | `TC-010` | Playwright builds, serves, caches online, disables network, reloads, runs all 13 tools offline; real SW update lifecycle verified against two consecutive builds; keyboard-only E2E navigation. | `npm run test:e2e` (`tests/e2e/*.spec.ts`) |
| `NFR-SEC-01`..`03`, `NFR-TST-01` | `TC-011` | Full test suite + coverage pass; zero `innerHTML`/storage leaks; docs match actual files. | `npm run test:coverage && npm run build && npm run test:e2e` |