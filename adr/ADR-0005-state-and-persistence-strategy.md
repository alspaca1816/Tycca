# ADR-0005: Ephemeral In-Memory Input State with Strict UI-Only LocalStorage

- **Status:** Accepted
- **Date:** 2026-12-07

## Context
Developer utilities routinely process sensitive artifacts: production JWTs containing user PII/scopes, proprietary SQL queries, internal hostnames in URLs/configs, and secret patterns. The baseline `index.html` stores only the active tool slug in `localStorage.getItem("devToolbox.tool")`.

## Problem
How should application state and browser storage be governed so user convenience (remembering active tool or formatter preferences) never compromises privacy by persisting sensitive inputs?

## Decision
1. **Ephemeral In-Memory Input State:** All tool inputs, outputs, parsed structures, and diff buffers exist strictly in in-memory variables and active DOM controls. Closing or reloading the tab permanently discards all tool payloads.
2. **Allowlisted UI Preferences Only:** Persistence is restricted to a single JSON object under `localStorage` key `devToolbox.prefs.v1` containing strictly non-sensitive UI settings:
   - `activeTool`: string (validated against registered `ToolRegistry` IDs)
   - `sqlDialect`: `'mysql' | 'postgresql' | 'sqlite' | 'tsql'`
   - `sqlIndent`: `'2' | '4' | 'tab'`
   - `cronDialect`: `'standard-5' | 'extended-6' | 'quartz-7'`
   - `diffView`: `'split' | 'unified'`
3. **Prohibited Storage Mechanisms:** `sessionStorage`, `IndexedDB`, cookies, and storing user content in `CacheStorage` are prohibited. No input history or auto-restore feature may be added.

## Alternatives Considered
1. **Persisting last input per tool in `localStorage` for convenience:** Rejected because persisting JWTs, SQL, or configuration files in unencrypted `localStorage` violates privacy requirements and exposes secrets on shared or inspected machines.
2. **Zero `localStorage` usage at all:** Rejected because preserving the baseline's active-tool memory (`devToolbox.tool`) and harmless formatter preferences improves usability with zero privacy risk.

## Consequences
- **Positive:** Zero risk of leaked tokens or queries in browser storage; simple, predictable state lifecycle; easy privacy auditing.
- **Negative:** Users lose unsaved inputs if they reload the browser tab (mitigated by `registerType: 'prompt'` in `ADR-0002` so Service Worker updates never reload unexpectedly).

## Risks
- Legacy key `devToolbox.tool` exists in baseline users' browsers. `src/core/storage.ts` will migrate `devToolbox.tool` on first read into `devToolbox.prefs.v1` and remove the legacy key. **Migration semantics (audit clarification, 2026-12-08; specified in TC-002 and `NFR-SEC-03`):**
  1. On first read, if `devToolbox.tool` exists, its value is validated against the registered `ToolRegistry` IDs; an unregistered or invalid value falls back to the default tool (`json`).
  2. The legacy key is removed **only after** `devToolbox.prefs.v1` has been successfully written (a failed write must not lose the legacy value).
  3. `devToolbox.prefs.v1` itself is schema-validated on every read: unknown keys and invalid values are dropped; a corrupt (unparseable) object is reset to defaults.
  4. No tool input or output is ever written during migration or normal operation.

## Implementation Implications
- Centralize all `localStorage` reads/writes inside `src/core/storage.ts` wrapped in `try/catch` (for restricted/private browsing contexts).

## References
- `docs/ARCHITECTURE.md` Section 8
- `task-cards/TC-002-shell-tool-registry-and-legacy-migration.md`