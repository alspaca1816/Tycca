# TC-008: Implement TOOL-05 — Cron Explainer (`cron`)

- **Task ID:** `TC-008`
- **Title:** Implement TOOL-05 — Cron Explainer (`cron`)
- **Priority:** P1
- **Status:** Ready (after `TC-002` and `CP-3`)
- **Dependencies:** `TC-002`
- **Related Requirements:** `FR-CRN-01`, `FR-CRN-02`, `FR-CRN-03`
- **Related ADRs:** `ADR-0003`, `ADR-0004`, `ADR-0005`

## 1. Objective
Implement `TOOL-05` (**Cron Explainer**) with an explicit dialect selector (`Standard 5-Field POSIX/Vixie`, `Extended 6-Field with Seconds`, and `Quartz 6/7-Field`), strict field-count and syntax validation, human-readable schedule descriptions via `cronstrue`, and clickable syntax examples.

## 2. Context
Different schedulers (Linux `crontab`, Kubernetes `CronJob`, Spring, Quartz) interpret 5-, 6-, and 7-field cron expressions and special characters (`?`, `L`, `W`, `#`) differently. Per `ADR-0004`, `cronstrue` generates the human-readable text, but a custom pre-validator in `cron.core.ts` must strictly validate field counts and dialect rules first so the tool never silently guesses an ambiguous dialect.

## 3. Target Areas
- `src/tools/cron/cron.core.ts` (create — explicit dialect definitions, strict field-count & token validator, `cronstrue` wrapper, field breakdown table data, curated examples per dialect)
- `src/tools/cron/cron.view.ts` (create — dialect selector, expression input, clickable example chips, human-readable description output, per-field breakdown display, dialect caveat notice)
- `src/tools/index.ts` (register `cronTool`)
- `tests/unit/cron.test.ts` (create)
- `tests/integration/cron.view.test.ts` (create)

## 4. Constraints
- Dialect must be explicitly selected by the user (defaulting to `standard-5`), never auto-guessed from field count.
- Quartz-specific modifiers (`?`, `L`, `W`, `#`) must be rejected with a clear message when `standard-5` or `extended-6` dialect is selected.
- Display a permanent caveat noting that cron execution depends on scheduler implementation, timezone, and day-of-month/day-of-week semantics.

## 5. Acceptance Criteria
1. Explains standard 5-field expressions (e.g., `*/15 * * * *`, `0 9 * * 1-5`, `0 0 1 * *`) accurately in human-readable English and breaks down each field (`Minute`, `Hour`, `Day of Month`, `Month`, `Day of Week`).
2. Rejects 6- or 7-field expressions when `Standard 5-Field` is selected with a clear field-count error (`Expected 5 fields for Standard POSIX cron, received 6`).
3. Supports `Extended 6-Field (Seconds)` (e.g., `30 0 12 * * *`) and `Quartz 6/7-Field` (e.g., `0 15 10 ? * MON-FRI`, `0 0 12 L * ? 2026`) when those dialects are explicitly chosen.
4. Rejects out-of-range numbers (`60` for minute, `25` for hour, `0` or `32` for day-of-month, `8` for day-of-week) with field-specific error messages.
5. Clicking any built-in example populates the input, selects its matching dialect, and renders the explanation immediately.

## 6. Tests
- `tests/unit/cron.test.ts`: Tests valid 5-field, 6-field, and Quartz 7-field expressions, day-of-week `0` and `7` as Sunday, named months/weekdays (`JAN`, `MON-FRI`), invalid field counts per dialect, out-of-range values, Quartz tokens rejected in `standard-5` mode, and empty input.
- `tests/integration/cron.view.test.ts`: Tests dialect switching, example click behavior, field breakdown rendering, and error message display.
- Run: `npm run typecheck && npm run test`.

## 7. Out of Scope
- Computing future timezone-aware next-run occurrence timestamps (would require heavy timezone DB packages).

## 8. Deliverables
- `src/tools/cron/cron.core.ts`, `src/tools/cron/cron.view.ts`, updated `src/tools/index.ts`, and passing unit/integration tests.