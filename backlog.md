# Future Backlog — Candidate Developer Tools

> **Scope Boundary:** Items in this backlog are **NOT** approved for the current implementation phase (`TC-001`–`TC-011`). Do not implement any item below unless promoted into a new approved Task Card after `CP-5`.

---

## Evaluation & Ranking Summary
The existing baseline `index.html` already includes basic implementations of **URL encode/decode** (`url`), **Timestamp conversion** (`ts`), **Base64 encode/decode** (`base64`), **UUID v4 generation** (`uuid`), and **SHA-1/256/384/512 hashing** (`hash`). Therefore, completely new high-value capabilities (**JSON Schema Validator**, **JSONPath Explorer**, and **Markdown Preview**) rank highest for future expansion, followed by targeted upgrades to existing baseline tools.

| Rank | Candidate | Overlap with Existing Baseline | Practical Value | Complexity | Recommendation |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | **JSON Schema Validator** | None (new) | High | Medium | **Top Priority Next** — essential for API contract validation offline. |
| **2** | **JSONPath Explorer** | None (new) | High | Low–Medium | **High Priority** — pairs directly with existing `json` formatter & `TOOL-04`. |
| **3** | **URL Inspector** | Extends baseline `url` tool | High | Low | **High Priority** — upgrades basic `encodeURIComponent` with structured query param table. |
| **4** | **Markdown Preview** | None (new) | Medium–High | Medium | **Recommended** — requires strict HTML sanitizer (`DOMPurify`) to keep CSP safe. |
| **5** | **Base64 / UTF-8 (+ Base64URL)** | Extends baseline `base64` tool | Medium | Low | **Quick Win** — minor extension to existing `src/tools/base64/`. |
| **6** | **Timestamp Converter (+ Timezones)** | Extends baseline `ts` tool | Medium | Low | **Quick Win** — extend existing `src/tools/ts/` with IANA timezone selector. |
| **7** | **UUID / ULID Generator** | Extends baseline `uuid` tool | Medium | Low | **Quick Win** — add monotonic ULID & UUID v7 to existing `src/tools/uuid/`. |
| **8** | **Hash Calculator (+ HMAC / File Hash)** | Extends baseline `hash` tool | Low–Medium | Low | **Low Priority** — baseline already covers SHA-1/256/384/512 text hashing. |

---

## Detailed Candidate Evaluations

### 1. JSON Schema Validator
- **Description:** Validate JSON payloads against a JSON Schema (Draft-07 / 2020-12) offline and display path-specific validation errors.
- **User Value:** High — lets backend and API developers verify request/response payloads against API contracts without external tools.
- **Potential Implementation Approach:** Pure `src/tools/json-schema/` module backed by `ajv` or `@cfworker/json-schema` (CSP-safe, no `new Function` code generation).
- **Dependencies:** `@cfworker/json-schema` (CSP-compatible without `unsafe-eval`, unlike default `ajv` standalone compilation).
- **Estimated Complexity:** Medium.
- **Potential Risks:** Standard `ajv` relies on runtime `new Function()` code generation, which violates strict `script-src 'self'` CSP unless precompiled or replaced with an interpreter-based validator.
- **Priority Recommendation:** Rank 1 (next release cycle).
- **Reason for Not Including in Current Scope:** Not part of the 6 core tools (`TOOL-01`–`TOOL-06`) specified for v2.0.

### 2. JSONPath Explorer
- **Description:** Evaluate JSONPath queries (e.g., `$.store.book[?(@.price < 10)].title`) against large JSON payloads with live match previews.
- **User Value:** High — accelerates API response debugging and payload filtering.
- **Potential Implementation Approach:** Pure `src/tools/jsonpath/` module using `jsonpath-plus` (with `eval: false` sandboxing) or RFC 9535 compliant `json-p3`.
- **Dependencies:** RFC 9535 JSONPath library without arbitrary JS `eval`.
- **Estimated Complexity:** Low–Medium.
- **Potential Risks:** Older JSONPath libraries allow arbitrary JavaScript filter expressions (`eval`), which would violate `ADR-0006` security rules.
- **Priority Recommendation:** Rank 2.
- **Reason for Not Including in Current Scope:** Deferred to prevent scope creep beyond `TOOL-01`–`TOOL-06`.

### 3. URL Inspector
- **Description:** Parse full URLs into protocol, host, port, pathname, hash, and editable query-parameter key/value rows, extending the existing `url` encode/decode tool.
- **User Value:** High — far more practical for API debugging than raw `encodeURIComponent` alone.
- **Potential Implementation Approach:** Extend `src/tools/url/` using native `new URL()` and `URLSearchParams` (zero external dependencies) while keeping raw encode/decode mode.
- **Dependencies:** None (native Web `URL` API).
- **Estimated Complexity:** Low.
- **Potential Risks:** Modifying existing `url` tool UI requires careful regression testing so existing encode/decode shortcuts remain intact.
- **Priority Recommendation:** Rank 3.
- **Reason for Not Including in Current Scope:** Baseline `url` tool is preserved as-is in `TC-002` to avoid unapproved feature churn.

### 4. Markdown Preview
- **Description:** Split-pane Markdown editor and sanitized HTML preview styled to match the CRT terminal theme.
- **User Value:** Medium–High — useful for authoring `README.md`, ADRs, and technical documentation offline.
- **Potential Implementation Approach:** `marked` or `markdown-it` paired with `DOMPurify` before rendering preview HTML.
- **Dependencies:** `marked` + `dompurify`.
- **Estimated Complexity:** Medium.
- **Potential Risks:** Introduces HTML rendering into an app that otherwise forbids `innerHTML` (`ADR-0006`), requiring strict sanitizer configuration and CSP review.
- **Priority Recommendation:** Rank 4.
- **Reason for Not Including in Current Scope:** Orthogonal to core data/code inspection tools and introduces sanitization surface area.

### 5. Base64 / UTF-8 (URL-Safe Base64 & File Support)
- **Description:** Extend the existing `base64` tool with RFC 4648 `base64url` (`-` and `_`, optional `=` padding) toggle and binary file-to-Base64 encoding.
- **User Value:** Medium — useful for JWT segments and binary payloads (note: `TOOL-01` already decodes JWT Base64URL automatically).
- **Potential Implementation Approach:** Add `URL-safe` checkbox to `src/tools/base64/`.
- **Dependencies:** None.
- **Estimated Complexity:** Low.
- **Potential Risks:** Low; must preserve default standard Base64 behavior.
- **Priority Recommendation:** Rank 5.
- **Reason for Not Including in Current Scope:** Existing `base64` tool already covers UTF-8 encode/decode.

### 6. Timestamp Converter (Multi-Timezone & Duration Math)
- **Description:** Extend the existing `ts` tool with selectable IANA timezones (`Intl.DateTimeFormat`), relative duration calculation, and ISO week numbers.
- **User Value:** Medium — helpful when debugging distributed server logs across regions.
- **Potential Implementation Approach:** Enhance `src/tools/ts/` using native `Intl.DateTimeFormat`.
- **Dependencies:** None.
- **Estimated Complexity:** Low.
- **Potential Risks:** Minimal; keep existing auto-detect Unix s/ms behavior intact.
- **Priority Recommendation:** Rank 6.
- **Reason for Not Including in Current Scope:** Existing `ts` tool already handles live Unix clock and Unix <-> ISO/Local conversion.

### 7. UUID / ULID Generator
- **Description:** Extend the existing `uuid` tool to support sortable ULIDs and time-ordered UUID v7 alongside UUID v4.
- **User Value:** Medium — useful for database primary-key design and distributed event tracing.
- **Potential Implementation Approach:** Add pure TypeScript ULID and RFC 9562 UUID v7 generators to `src/tools/uuid/`.
- **Dependencies:** None (pure TS + `crypto.getRandomValues`).
- **Estimated Complexity:** Low.
- **Potential Risks:** Minimal.
- **Priority Recommendation:** Rank 7.
- **Reason for Not Including in Current Scope:** Existing `uuid` tool already provides v4 generation.

### 8. Hash Calculator (File Checksums & HMAC)
- **Description:** Extend the existing `hash` tool (`SHA-1`, `SHA-256`, `SHA-384`, `SHA-512`) with local file drag-and-drop checksum verification (`ArrayBuffer` -> `crypto.subtle.digest`).
- **User Value:** Low–Medium — helpful for verifying downloaded release artifacts offline.
- **Potential Implementation Approach:** Add `FileReader` / `file.arrayBuffer()` input option to `src/tools/hash/`.
- **Dependencies:** None.
- **Estimated Complexity:** Low.
- **Potential Risks:** Large files (> 100 MB) require chunked reading or size limits to prevent memory spikes.
- **Priority Recommendation:** Rank 8.
- **Reason for Not Including in Current Scope:** Existing `hash` tool already covers text digests for SHA-1/256/384/512.