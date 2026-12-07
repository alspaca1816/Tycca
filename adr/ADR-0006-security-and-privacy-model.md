# ADR-0006: Defense-in-Depth Client Security, Safe Parsing, and Trust-Boundary UX

- **Status:** Accepted
- **Date:** 2026-12-07

## Context
Although DevTool Kit has no backend, processing untrusted user inputs (malformed JWTs, YAML documents with custom tags, HTML/script strings in Text Diff or Regex Tester, and SQL statements) in the browser introduces client-side risks: DOM-based XSS, prototype pollution, arbitrary YAML tag execution, and user misinterpretation of security guarantees (e.g., assuming a decoded JWT is cryptographically verified).

## Problem
What technical controls and UI trust indicators are required to prevent client-side injection/parsing attacks and prevent users from making dangerous security assumptions?

## Decision
Enforce four mandatory security and privacy controls:
1. **Strict Content Security Policy (CSP):** Embed a `<meta http-equiv="Content-Security-Policy">` tag in `index.html` restricting `default-src 'self'`, `script-src 'self'`, `worker-src 'self'`, `connect-src 'self'`, `img-src 'self' data:`, `object-src 'none'`, and `form-action 'none'`.
2. **XSS-Safe DOM Rendering:** Prohibit `innerHTML` with any user-derived or parsed data across all views. Construct match highlights (`TOOL-02`), diff lines (`TOOL-03`), and JSON/claim displays (`TOOL-01`, `TOOL-04`) exclusively via `document.createElement` and `textContent`.
3. **Safe Parser Configuration:** Configure `yaml` with `schema: 'core'` (blocking `!!js/function` or arbitrary tag instantiation) and strip `__proto__` / `constructor` prototype keys when converting parsed objects.
4. **Explicit Trust-Boundary Banners:**
   - `TOOL-01` (JWT Decoder): Permanent amber banner clarifying that decoding does **not** verify signatures and that payloads are Base64URL-encoded, not encrypted. No secret/public key inputs are accepted.
   - `TOOL-06` (SQL Formatter): Permanent banner clarifying that formatting does **not** validate SQL semantics or execute queries.

## Alternatives Considered
1. **HTML sanitization library (e.g., DOMPurify) with `innerHTML`:** Rejected because the application never needs to render arbitrary HTML—using `textContent` and `createTextNode` is faster, zero-dependency, and immune to sanitizer bypasses.
2. **Adding optional HMAC/RSA JWT signature verification:** Rejected because it falls outside the offline decoding scope and encourages users to paste production signing secrets into a browser tool.

## Consequences
- **Positive:** Eliminates DOM XSS vectors, blocks accidental external network leaks via CSP, and establishes clear security expectations for developers using the tools.
- **Negative:** Requires disciplined DOM node construction in view modules (`*.view.ts`).

## Risks
- Inline `<style>` in Vite dev mode or Workbox scripts must comply with CSP (`style-src 'self' 'unsafe-inline'`, `script-src 'self'`). Verified during `TC-003` and `TC-010`.

## Implementation Implications
- Audit all views during `TC-010` / `TC-011` for zero `innerHTML` assignments on dynamic data and zero `console.log` calls on user inputs.

## References
- `docs/ARCHITECTURE.md` Sections 6.2 and 8
- `task-cards/TC-004-tool-01-jwt-decoder.md`, `task-cards/TC-007-tool-04-data-format-converter.md`