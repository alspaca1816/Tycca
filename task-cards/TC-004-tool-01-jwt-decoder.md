# TC-004: Implement TOOL-01 — JWT Decoder (`jwt`)

- **Task ID:** `TC-004`
- **Title:** Implement TOOL-01 — JWT Decoder (`jwt`)
- **Priority:** P1
- **Status:** Ready (after `TC-002` and `CP-3`)
- **Dependencies:** `TC-002`
- **Related Requirements:** `FR-JWT-01`, `FR-JWT-02`, `FR-JWT-03`, `FR-JWT-04`, `NFR-SEC-01`, `NFR-SEC-02`
- **Related ADRs:** `ADR-0003`, `ADR-0004`, `ADR-0005`, `ADR-0006`

## 1. Objective
Implement `TOOL-01` (**JWT Decoder**) using native browser Base64URL and UTF-8 decoding so developers can inspect JWT headers, payloads, signature segments, and human-readable standard claims (`iss`, `sub`, `aud`, `exp`, `nbf`, `iat`, `jti`) completely offline with explicit unverified trust-boundary warnings and zero persistence.

## 2. Context
Per `ADR-0004` and `ADR-0006`, JWT decoding requires zero external libraries and must never accept signing secrets, perform server calls, log token strings, or persist tokens in browser storage. Users must see an unambiguous warning that decoding does not verify authenticity and that JWT payloads are Base64URL-encoded, not encrypted.

## 3. Target Areas
- `src/tools/jwt/jwt.core.ts` (create — pure Base64URL decoder, JSON parser, claim extractor, timestamp formatter)
- `src/tools/jwt/jwt.view.ts` (create — terminal UI panel, permanent unverified warning banner, header/payload/signature/claims outputs, copy & clear buttons)
- `src/tools/index.ts` (register `jwtTool` at shortcut position `8`)
- `tests/unit/jwt.test.ts` (create)
- `tests/integration/jwt.view.test.ts` (create)

## 4. Constraints
- Zero external npm packages for JWT decoding.
- Do NOT add secret key inputs or cryptographic signature verification.
- Do NOT write pasted tokens to `localStorage`, `sessionStorage`, `IndexedDB`, or `console.log`.
- Render all decoded JSON and claim values using `textContent` / `createElement` (never `innerHTML`).

## 5. Acceptance Criteria
1. Pasting a valid 3-segment JWT (`header.payload.signature`) renders pretty-printed JSON for Header and Payload, plus the raw Base64URL Signature segment.
2. Standard claims (`iss`, `sub`, `aud`, `exp`, `nbf`, `iat`, `jti`) are displayed in a dedicated Claims summary when present; numeric `exp`, `nbf`, and `iat` display UTC ISO-8601 time, local time, and relative expiration status (`EXPIRED` vs. `VALID / NOT EXPIRED` against current time).
3. Unsecured JWTs (JWS `alg: "none"`) are **three-segment strings with an empty signature** (`header.payload.` with trailing period, per RFC 7519 §6 / RFC 7515 §7.1 — not "two-segment tokens"): they decode cleanly with an explicit warning noting the empty signature. A two-segment input without the trailing period (`header.payload`) is rejected as a wrong-segment-count error under AC4.
4. Malformed tokens (wrong segment count — including two-segment inputs and four or more segments, invalid Base64URL, or invalid JSON) display clear `.out.err` diagnostic messages without throwing uncaught errors.
5. A permanent amber banner states: `"UNVERIFIED DECODED VIEW — Signature is NOT verified. JWT payloads are Base64URL-encoded, not encrypted."` Decoding never verifies signatures and never establishes token authenticity or integrity.
6. Clicking `Clear` wipes the input and all output panels; `localStorage` never contains any pasted JWT text.

## 6. Tests
- `tests/unit/jwt.test.ts`: Tests valid 3-segment token; unsecured `alg: "none"` token (`header.payload.` — three segments, empty signature) decodes with empty-signature warning; two-segment input without trailing period rejected as wrong segment count; Unicode characters in claims; expired vs. active `exp` timestamps; missing optional claims; malformed segment counts; invalid Base64URL; and invalid JSON payload, plus `fast-check` round-trip tests on arbitrary JSON claim objects.
- `tests/integration/jwt.view.test.ts`: Mounts `jwtTool`, tests paste -> decode -> copy -> clear flow, verifies warning banner text, and asserts `localStorage` contains zero token substrings.
- Run: `npm run typecheck && npm run test`.

## 7. Out of Scope
- JWT signature verification (HS256/RS256/ES256) or JWT token generation/signing.

## 8. Deliverables
- `src/tools/jwt/jwt.core.ts`, `src/tools/jwt/jwt.view.ts`, updated `src/tools/index.ts`, and passing unit/integration tests.