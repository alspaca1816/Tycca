# ADR-0007: Dedicated Web Worker with Hard Termination Timeout for Regex Tester

- **Status:** Accepted
- **Date:** 2026-12-07

## Context
JavaScript's native `RegExp` engine uses backtracking, which is susceptible to catastrophic backtracking (ReDoS) on adversarial patterns such as `(a+)+$` against `"aaaaaaaaaaaaaaaaaaaaaaaa!"`. Executing arbitrary user-entered regular expressions on the main UI thread can freeze the entire browser tab and make the application unresponsive.

## Problem
How do we provide exact ECMAScript `RegExp` behavior (including flags, match indices, and capture groups) while guaranteeing the UI remains responsive when a user submits a slow or pathological pattern?

## Decision
Execute all regex compilation and matching inside a **dedicated module Web Worker** (`src/workers/regex.worker.ts`) controlled by a **hard timeout watchdog (`1500ms` default)** on the main thread:
1. Main thread posts `{ requestId, pattern, flags, text, maxMatches }` to the worker and starts a `setTimeout` watchdog.
2. If the worker posts results before the deadline, the watchdog is cleared and results are rendered.
3. If the watchdog fires first, the main thread immediately invokes `worker.terminate()` (the only reliable way in browsers to abort synchronous JS execution), marks the request timed out, displays an actionable `.out.err` explanation, and lazily instantiates a fresh worker on the next run.
4. Inside the worker, zero-length matches (`match[0].length === 0`) advance `lastIndex` by one code point (when `u` flag is set) or one UTF-16 unit to prevent infinite loops on global/sticky patterns like `.*` or `a*`.

## Alternatives Considered
1. **Synchronous main-thread execution with iteration counters:** Rejected because a single `regex.exec(text)` call in native V8/SpiderMonkey C++ code blocks the thread until completion; JS-level loop counters cannot interrupt a single catastrophic `exec()` step.
2. **Third-party linear-time regex library (e.g., `re2js`):** Rejected because RE2 does not support standard JavaScript features like backreferences and lookbehinds, violating the requirement for standard JavaScript regular-expression semantics.

## Consequences
- **Positive:** Guarantees main-thread responsiveness even against worst-case ReDoS patterns; preserves 100% native JS `RegExp` semantics; worker bundle is automatically precached offline by Vite + Workbox.
- **Negative:** Adds asynchronous message-passing state (stale `requestId` responses from superseded keystrokes must be ignored) and requires mocking/testing worker messaging in unit/integration tests.

## Risks
- Rapid typing could spawn excessive worker messages if unthrottled. Mitigated by debouncing live evaluation (`120ms`) and ignoring responses whose `requestId` does not match the latest active request.

## Implementation Implications
- Extract pure regex execution logic into a helper shared by `src/workers/regex.worker.ts` and `tests/unit/regex.test.ts` so both direct logic and worker timeout recovery are tested.

## References
- `docs/ARCHITECTURE.md` Section 6.1 and 6.2
- `task-cards/TC-005-tool-02-regex-tester.md`