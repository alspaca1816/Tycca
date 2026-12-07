# TC-006: Implement TOOL-03 — Text Diff (`diff`)

- **Task ID:** `TC-006`
- **Title:** Implement TOOL-03 — Text Diff (`diff`)
- **Priority:** P1
- **Status:** Ready (after `TC-002` and `CP-3`)
- **Dependencies:** `TC-002`
- **Related Requirements:** `FR-DIF-01`, `FR-DIF-02`, `FR-DIF-03`, `FR-DIF-04`, `NFR-SEC-02`
- **Related ADRs:** `ADR-0003`, `ADR-0004`, `ADR-0006`

## 1. Objective
Implement `TOOL-03` (**Text Diff**) using `diff` (`jsdiff`) to compare Original and Modified text inputs with selectable **Side-by-Side** and **Unified** views, line addition/removal/unchanged counters, an optional whitespace-insensitive toggle, and large-input protection.

## 2. Context
Per `ADR-0004`, `jsdiff` (`diffLines` and `diffWordsWithSpace`) provides accurate Myers diff computation offline. By default, whitespace differences are preserved so indentation or trailing-space changes are never silently ignored; users can opt into whitespace-insensitive comparison via a checkbox.

## 3. Target Areas
- `src/tools/diff/diff.core.ts` (create — line & intra-line diff computation, unified patch formatter, stats counter, large-input threshold detector)
- `src/tools/diff/diff.view.ts` (create — Original & Modified textareas, Side-by-Side vs. Unified mode toggle, Ignore Whitespace toggle, Swap Inputs button, Copy Unified Diff & Clear buttons)
- `src/tools/index.ts` (register `diffTool` at shortcut position `0`)
- `tests/unit/diff.test.ts` (create)
- `tests/integration/diff.view.test.ts` (create)

## 4. Constraints
- Default comparison must be **whitespace-sensitive** (`ignoreWhitespace: false`).
- Default presentation on desktop (`> 780px`) is **Side-by-Side**, with **Unified** selectable via toggle (and responsive stacking on mobile).
- Large inputs (`> 5,000` lines or `> 200,000` characters) must trigger a warning banner and skip expensive intra-line word diffing to keep UI latency under `200ms`.
- Render all diff lines via `textContent` (never `innerHTML`).

## 5. Acceptance Criteria
1. Identical inputs display `"No differences found"` with `0` additions and `0` removals.
2. Additions, removals, and unchanged lines are visually distinguished with line numbers, `+`/`-` prefixes, and summary counters.
3. Trailing spaces or indentation changes appear as differences by default and disappear when `"Ignore whitespace"` is checked.
4. Switching between `"Side-by-side"` and `"Unified"` updates the rendered diff layout without losing input text.
5. Inputs exceeding `5,000` lines display an amber large-input notice and complete rendering without freezing.

## 6. Tests
- `tests/unit/diff.test.ts`: Tests identical texts, completely different texts, insertions, deletions, replacements, empty left/right/both inputs, whitespace differences (sensitive vs. insensitive), unified patch text output, and large-input (> 5,000 lines) fallback flag.
- `tests/integration/diff.view.test.ts`: Tests view mode switching, whitespace toggle, copy unified diff button, clear button, and safe rendering of HTML tags inside diff text.
- Run: `npm run typecheck && npm run test`.

## 7. Out of Scope
- Three-way merge conflict resolution or file-system directory diffing.

## 8. Deliverables
- `src/tools/diff/diff.core.ts`, `src/tools/diff/diff.view.ts`, updated `src/tools/index.ts`, and passing unit/integration tests.