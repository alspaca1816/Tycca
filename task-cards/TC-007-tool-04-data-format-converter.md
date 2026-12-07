# TC-007: Implement TOOL-04 — JSON / YAML / TOML Converter (`converter`)

- **Task ID:** `TC-007`
- **Title:** Implement TOOL-04 — JSON / YAML / TOML Converter (`converter`)
- **Priority:** P1
- **Status:** Ready (after `TC-002` and `CP-3`)
- **Dependencies:** `TC-002`
- **Related Requirements:** `FR-CNV-01`, `FR-CNV-02`, `FR-CNV-03`, `NFR-SEC-01`, `NFR-SEC-02`
- **Related ADRs:** `ADR-0003`, `ADR-0004`, `ADR-0006`

## 1. Objective
Implement `TOOL-04` (**Data Format Converter**) enabling safe, bidirectional conversion across **JSON**, **YAML**, and **TOML** using `yaml` and `smol-toml`, with explicit non-blocking warnings whenever format differences alter data representation or precision, plus copy and local file download controls.

## 2. Context
JSON, YAML, and TOML do not share an identical data model. Per `ADR-0004` and `ADR-0006`, conversions must use safe YAML parsing (`schema: 'core'`, no custom tag execution) and surface explicit amber warnings for lossy conversions: TOML date/time values coerced to strings in JSON/YAML, TOML 64-bit integers (`BigInt`) exceeding `Number.MAX_SAFE_INTEGER`, YAML anchors/aliases expanded into duplicated values, YAML non-string keys or `NaN`/`Infinity` scalars, and TOML's inability to represent `null` or non-object roots.

## 3. Target Areas
- `src/tools/converter/converter.core.ts` (create — safe parsers/serializers for JSON, YAML, TOML, AST inspection for anchors/aliases/dates/bigints, structured warnings & syntax error reporting)
- `src/tools/converter/converter.view.ts` (create — source format selector, target format selector, swap button, input textarea, amber warnings panel, formatted output panel, Copy & Download `.json`/`.yaml`/`.toml` buttons)
- `src/tools/index.ts` (register `converterTool`)
- `tests/unit/converter.test.ts` (create)
- `tests/integration/converter.view.test.ts` (create)

## 4. Constraints
- Do NOT modify or remove the existing `json` (`{}`) tool; `converter` is a dedicated multi-format conversion tool.
- YAML parsing must enforce `schema: 'core'` and reject unsafe custom tags (`!!js/function`, `!!python/object`, etc.).
- Strip `__proto__` and `constructor` keys during object normalization to prevent prototype pollution.
- Never claim conversions are universally lossless; always emit structured warnings when coercion occurs.

## 5. Acceptance Criteria
1. Converts valid inputs across all 6 pairs (`JSON -> YAML`, `JSON -> TOML`, `YAML -> JSON`, `YAML -> TOML`, `TOML -> JSON`, `TOML -> YAML`).
2. Invalid syntax in any input format displays a descriptive `.out.err` message including line/column info when provided by the parser.
3. Converting TOML containing local/offset dates or times (`2026-12-07T10:00:00Z` or `2026-12-07`) to JSON or YAML succeeds and displays a warning that temporal types were serialized as strings.
4. Converting TOML containing integers `> 9007199254740991` (`Number.MAX_SAFE_INTEGER`) succeeds and displays an explicit integer-precision warning.
5. Converting YAML containing anchors (`&base`) and aliases (`*base`) succeeds and displays a warning that alias references were expanded into duplicated values.
6. Converting JSON/YAML containing `null` or a root array to TOML displays a clear error explaining that TOML requires a root table and does not support `null`.
7. Unsafe YAML tags (`!!js/function`) are rejected with an error.
8. Copy and Download buttons work offline (`Blob` download triggers `converted.json` / `converted.yaml` / `converted.toml`).

## 6. Tests
- `tests/unit/converter.test.ts`: Tests all 6 conversion directions, nested structures, arrays, booleans, numbers, `null` -> TOML error, syntax errors, TOML `TomlDate` warning, TOML `BigInt` precision warning, YAML anchor/alias warning, YAML `NaN`/`Infinity` warning, unsafe YAML tag rejection, and `fast-check` round-trip invariants on safe JSON-compatible objects.
- `tests/integration/converter.view.test.ts`: Tests format selectors, swap button, warning banner rendering, copy, and download trigger.
- Run: `npm run typecheck && npm run test`.

## 7. Out of Scope
- XML, CSV, or INI format support.

## 8. Deliverables
- `src/tools/converter/converter.core.ts`, `src/tools/converter/converter.view.ts`, updated `src/tools/index.ts`, and passing unit/integration tests.