# ADR-0003: Uniform ToolDefinition Contract and Pure Core / View Split

- **Status:** Accepted
- **Date:** 2026-12-07

## Context
The application will host 13 distinct tools (7 preserved baseline tools plus 6 new tools). In the existing codebase, tool metadata, navigation buttons, keyboard shortcuts, and DOM handlers are tightly coupled inside a single IIFE in `index.html`.

## Problem
How do we structure tool modules so that adding or modifying a tool requires zero changes to the application shell, prevents cross-tool regressions, and allows pure unit testing without DOM simulation?

## Decision
Introduce a lightweight **`ToolRegistry`** (`src/core/tool-registry.ts`) and mandate a **two-file per tool pattern**:
1. `src/tools/<id>/<id>.core.ts`: Pure TypeScript functions accepting typed inputs/options and returning discriminated result objects (`{ ok: true, ... } | { ok: false, error }`). Zero DOM or browser-storage imports allowed.
2. `src/tools/<id>/<id>.view.ts`: Exports a `ToolDefinition` object implementing `mount(container, ctx)` and delegating all computation to `<id>.core.ts` (or a worker).
3. `src/main.ts` registers all 13 `ToolDefinition` objects in a single declarative array, dynamically generating navigation buttons, panel containers, and keyboard shortcut mappings (`1`–`9`, `0`, plus `Alt+1`..`Alt+3` / `[` `]` cycling).

## Alternatives Considered
1. **Web Components (`customElements.define`) per tool:** Rejected because shadow DOM encapsulation complicates sharing the global CRT scanline/theme stylesheet (`terminal.css`) without adding meaningful architectural benefit.
2. **Single-file per tool mixing DOM and parsing logic:** Rejected because testing parsing edge cases (e.g., JWT claims, TOML precision warnings, cron field errors) would require mounting DOM nodes for every unit test.

## Consequences
- **Positive:** Adding a future tool requires creating `src/tools/<new>/` and adding one entry to the registry list; Level 1 unit tests execute in milliseconds in pure Node/Vitest; errors inside one tool's `mount()` are isolated by a shell boundary wrapper.
- **Negative:** Requires migrating the 7 existing tools into the `*.core.ts` / `*.view.ts` layout during foundation setup (`TC-002`).

## Risks
- Over-abstracting shared UI controls could make tool-specific layouts rigid. Mitigated by keeping `ToolDefinition.mount()` imperative with access to raw `HTMLElement` containers alongside optional helpers in `src/ui/components.ts`.

## Implementation Implications
- Implemented in `TC-002` and followed by all tool Task Cards (`TC-004` through `TC-009`).

## References
- `docs/ARCHITECTURE.md` Sections 4 and 5
- `task-cards/TC-002-shell-tool-registry-and-legacy-migration.md`