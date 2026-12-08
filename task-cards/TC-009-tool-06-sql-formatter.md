# TC-009: Implement TOOL-06 — SQL Formatter (`sql`)

- **Task ID:** `TC-009`
- **Title:** Implement TOOL-06 — SQL Formatter (`sql`)
- **Priority:** P1
- **Status:** Ready (after `TC-002` and `CP-3`)
- **Dependencies:** `TC-002`
- **Related Requirements:** `FR-SQL-01`, `FR-SQL-02`, `NFR-SEC-01`, `NFR-SEC-02`
- **Related ADRs:** `ADR-0003`, `ADR-0004`, `ADR-0005`, `ADR-0006`

## 1. Objective
Implement `TOOL-06` (**SQL Formatter**) using `sql-formatter` with selectable SQL dialects (**MySQL**, **PostgreSQL**, **SQLite**, **SQL Server / T-SQL**), configurable indentation and keyword capitalization, Copy/Clear controls, and a permanent non-execution / non-validation disclaimer banner.

## 2. Context
Per `ADR-0004` and `ADR-0006`, `sql-formatter` formats SQL queries offline across major relational dialects. The interface must clearly state that formatting SQL does not validate database schema or execute statements, and no database credentials or connections are ever requested.

## 3. Target Areas
- `src/tools/sql/sql.core.ts` (create — dialect mapping `mysql` | `postgresql` | `sqlite` | `tsql`, indent & keywordCase configuration, `sql-formatter` wrapper, structured error handling for the errors the formatter actually detects)
- `src/tools/sql/sql.view.ts` (create — dialect selector, indent selector, keyword case selector, SQL input textarea, formatted SQL output panel, Copy & Clear buttons, non-execution disclaimer banner)
- `src/tools/index.ts` (register `sqlTool`)
- `tests/unit/sql.test.ts` (create)
- `tests/integration/sql.view.test.ts` (create)

## 4. Constraints
- Never execute SQL or request database connection strings/credentials.
- Persist only non-sensitive formatter preferences (`sqlDialect`, `sqlIndent`) via `src/core/storage.ts`, never SQL query text.
- Render formatted SQL via `textContent` (never `innerHTML`).

## 5. Acceptance Criteria
1. Formats SQL queries cleanly across all 4 required dialects: `MySQL`, `PostgreSQL`, `SQLite`, and `SQL Server (T-SQL)` (including dialect-specific identifiers such as backticks `` `col` `` in MySQL, `"col"` / `$1` in PostgreSQL, and `[col]` / `TOP` in SQL Server).
2. Supports indentation choices (`2 spaces`, `4 spaces`, `Tabs`) and keyword capitalization (`UPPER`, `lower`, `preserve`).
3. Preserves string literals, line comments (`--`), block comments (`/* */`), CTEs (`WITH`), nested subqueries, and `JOIN` clauses accurately.
4. **Formatter-detected errors only (audit correction 2026-12-07, verified against `sql-formatter@15.x`):** `sql-formatter` is a formatter, **not** a semantic SQL validator. It throws only on tokenization/parser-level errors — e.g. an unterminated string literal throws `Parse error: Unexpected "'…" at line L column C` — which must be caught and displayed as a clear `.out.err` message without crashing the UI. Semantically invalid but tokenizable SQL (e.g. `SELECT FROM WHERE`, `SELECT , FROM t`) formats **without** an error; this must be treated as a documented limitation (covered by the AC5 banner), not as a defect, and must not be reported as an error. Known tokenizer limitation: an unclosed block comment is silently formatted as division operators (`SELECT 1 /* oops` → `1 / * oops`) — documented limitation, tested as current behavior.
5. Permanent banner displays: `"FORMATTED ONLY — Formatting SQL does not validate schema correctness or execute queries."`
6. Copy and Clear buttons function properly.

## 6. Tests
- `tests/unit/sql.test.ts`: Tests `mysql`, `postgresql`, `sqlite`, and `tsql` dialects, nested queries, `JOIN`s, line & block comments, string literal preservation, CTEs, `2`/`4`/`tab` indentation, `upper`/`lower`/`preserve` keyword casing, empty input, and error handling split by what the formatter actually detects: **(a)** unterminated string literal throws and is caught/displayed; **(b)** semantically invalid but tokenizable SQL (`SELECT FROM WHERE`) formats without error (asserted as documented no-semantic-validation behavior); **(c)** unclosed block comment formats silently as operators (documented limitation).
- `tests/integration/sql.view.test.ts`: Tests dialect/indent/case controls, disclaimer banner visibility, copy, and clear controls.
- Run: `npm run typecheck && npm run test`.

## 7. Out of Scope
- SQL execution, query plan analysis, schema validation, or database connections.

## 8. Deliverables
- `src/tools/sql/sql.core.ts`, `src/tools/sql/sql.view.ts`, updated `src/tools/index.ts`, and passing unit/integration tests.