# TC-005: Implement TOOL-02 — Regex Tester with Web Worker Isolation (`regex`)

- **Task ID:** `TC-005`
- **Title:** Implement TOOL-02 — Regex Tester with Web Worker Isolation (`regex`)
- **Priority:** P1
- **Status:** Ready (after `TC-002` and `CP-3`)
- **Dependencies:** `TC-002`
- **Related Requirements:** `FR-REX-01`, `FR-REX-02`, `FR-REX-03`, `FR-REX-04`, `NFR-SEC-02`
- **Related ADRs:** `ADR-0003`, `ADR-0004`, `ADR-0006`, `ADR-0007`

## 1. Objective
Implement `TOOL-02` (**Regex Tester**) using native ECMAScript `RegExp` semantics executed inside a dedicated Web Worker (`src/workers/regex.worker.ts`) with a hard `worker.terminate()` timeout watchdog so developers can test patterns, flags, match highlights, positions, and capture groups without risking main-thread UI freezes.

## 2. Context
Per `ADR-0007`, user-supplied regular expressions can exhibit catastrophic backtracking (ReDoS). Running matching inside a Web Worker with a `1500ms` timeout watchdog allows terminating hung workers immediately and respawning a clean worker while preserving exact JavaScript `RegExp` semantics.

## 3. Target Areas
- `src/tools/regex/regex.core.ts` (create — pure ECMAScript `RegExp` compilation, flag validation, safe zero-length match loop, capture-group extraction, match cap)
- `src/workers/regex.worker.ts` (create — Web Worker message handler delegating to `regex.core.ts`)
- `src/tools/regex/regex.view.ts` (create — pattern input, flag toggles `g,i,m,s,u,y,d`, test text input, timeout watchdog controller, safe DOM `<mark>` match highlighter, match count/positions/groups table)
- `src/tools/index.ts` (register `regexTool` at shortcut position `9`)
- `tests/unit/regex.test.ts` (create)
- `tests/integration/regex.view.test.ts` (create)

## 4. Constraints
- Zero external regex libraries; must follow native JS `RegExp` semantics.
- Zero-length matches (`match[0].length === 0`) with `g` or `y` flags must advance `lastIndex` safely (code-point aware when `u` flag is active) so patterns like `a*` or `^` terminate immediately.
- Never render highlighted matches via `innerHTML`; build alternating `document.createTextNode()` and `<mark>` elements to prevent XSS when test text contains `<script>` or HTML tags.
- Cap DOM-rendered highlight spans at `2,000` and total collected matches at `10,000` with a clear truncation notice on huge outputs.

## 5. Acceptance Criteria
1. Supports pattern input, test string input, and checkboxes for flags `g`, `i`, `m`, `s`, `u`, `y`, and `d`.
2. Displays total match count, exact `[start, end)` character positions, highlighted matches in preview pane, and numbered/named capture groups for each match.
3. Invalid regex syntax displays the exact `SyntaxError` message in `.out.err` without crashing.
4. Zero-length patterns (`a*`, `\b`, `^`) complete immediately without infinite loops.
5. When a worker execution exceeds the timeout (`1500ms` default, configurable for testing), the view calls `worker.terminate()`, displays an `.out.err` timeout message explaining potential catastrophic backtracking, and remains responsive for subsequent valid patterns.

## 6. Tests
- `tests/unit/regex.test.ts`: Tests valid patterns, `g`/`m`/`i`/`s`/`u`/`y`/`d` flags, numbered & named capture groups, empty matches (`a*`), invalid syntax errors, and match cap truncation.
- `tests/integration/regex.view.test.ts`: Tests DOM highlight rendering with HTML special characters (`<script>alert(1)</script>` escaped safely as text nodes), capture group table rendering, and mocked worker timeout calling `terminate()` and recovering on the next input.
- Run: `npm run typecheck && npm run test && npm run build` (verifying `regex.worker` compiles cleanly into `dist/` **and that the emitted `dist/assets/regex.worker-*.js` chunk is present in the Workbox precache manifest**, so the worker is available offline per TC-003 AC3).

## 7. Out of Scope
- Regex replace/substitution mode or non-JavaScript regex flavors (PCRE/Python).

## 8. Deliverables
- `src/tools/regex/regex.core.ts`, `src/workers/regex.worker.ts`, `src/tools/regex/regex.view.ts`, updated `src/tools/index.ts`, and passing tests.