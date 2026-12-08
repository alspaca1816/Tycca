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
JSON, YAML, and TOML do not share an identical data model. Per `ADR-0004` and `ADR-0006`, conversions must use safe YAML parsing and surface explicit amber warnings for lossy conversions: TOML date/time values coerced to strings in JSON/YAML, TOML 64-bit integers (`BigInt`) exceeding `Number.MAX_SAFE_INTEGER`, YAML anchors/aliases expanded into duplicated values, YAML non-string keys or `NaN`/`Infinity` scalars, and TOML's inability to represent `null` or non-object roots.

> **Red-team audit note (2026-12-07, verified against `yaml@2.9.1` and `smol-toml@1.9.1`):**
> 1. **YAML tag safety:** `schema: 'core'` does **not** reject unknown/custom tags — `!!js/function`, `!!python/object/apply:os.system`, local `!CustomTag`, and `!!binary` all parse without error, with the tag silently dropped and the value returned as plain data (e.g. `!!python/object/apply:os.system ["echo hi"]` → `["echo hi"]`). The only reliable detection is `parseDocument(source, { schema: 'core' })` followed by rejection whenever `doc.warnings` contains a `TAG_RESOLVE_FAILED` entry. No code execution occurs either way, but silent tag dropping mangles data and must be treated as an input error.
> 2. **YAML non-finite scalars:** `.nan` / `.inf` silently resolve to `null` under the core schema (no warning) — the `NaN`/`Infinity` warning required by `FR-CNV-03` must be produced by explicit AST inspection (exported `Scalar` nodes with non-finite `value`).
> 3. **YAML large integers:** `Yaml.parse` of integers beyond `Number.MAX_SAFE_INTEGER` loses precision (e.g. `9223372036854775807` → `9223372036854776000`) unless `{ intAsBigInt: true }` is passed.
> 4. **TOML large integers:** default `parse()` **throws** `TomlError` ("integer value cannot be represented losslessly") for integers beyond `Number.MAX_SAFE_INTEGER`; `parse(source, { integersAsBigInt: true })` is therefore **mandatory**. `toml.stringify()` emits BigInt values as exact integer literals; `JSON.stringify` throws on BigInt, so JSON-target serialization must be deliberate (see AC4). `TomlDate` values expose `isDate()`, `isDateTime()`, `isTime()`, `isLocal()`, and a kind-preserving `toISOString()` (e.g. `2026-12-07T10:00:00.000+05:00`, `2026-12-07`, `07:32:00.000`).

## 3. Target Areas
- `src/tools/converter/converter.core.ts` (create — parsers/serializers for JSON, YAML, TOML; YAML parsing via `parseDocument(source, { schema: 'core' })` with rejection on any `TAG_RESOLVE_FAILED` warning and AST inspection for anchors/aliases (`Alias` nodes), non-finite scalars, and non-string keys; TOML parsing via `parse(source, { integersAsBigInt: true })`; `TomlDate` kind-aware serialization; BigInt-aware serialization for each target; structured warnings & syntax error reporting that never echoes input payload values)
- `src/tools/converter/converter.view.ts` (create — source format selector, target format selector, swap button, input textarea, amber warnings panel, formatted output panel, Copy & Download `.json`/`.yaml`/`.toml` buttons)
- `src/tools/index.ts` (register `converterTool`)
- `tests/unit/converter.test.ts` (create)
- `tests/integration/converter.view.test.ts` (create)

## 4. Constraints
- Do NOT modify or remove the existing `json` (`{}`) tool; `converter` is a dedicated multi-format conversion tool.
- YAML parsing must enforce `schema: 'core'` **and reject any input for which `parseDocument()` reports a `TAG_RESOLVE_FAILED` warning** (unknown/custom tags such as `!!js/function`, `!!python/object`, local `!CustomTag`, `!!binary`), with a controlled error reporting only the tag name and line/column — never echoing values, never logging input content.
- TOML parsing must use `parse(source, { integersAsBigInt: true })` so 64-bit integers are preserved losslessly as `BigInt`.
- Strip `__proto__` and `constructor` keys during object normalization to prevent prototype pollution.
- Never claim conversions are universally lossless; always emit structured warnings when coercion occurs.
- Error and warning messages must be controlled and bounded — they may include line/column and a short excerpt pointer, but must not echo full input payloads or log sensitive content to the console.

## 5. Acceptance Criteria
1. Converts valid inputs across all 6 pairs (`JSON -> YAML`, `JSON -> TOML`, `YAML -> JSON`, `YAML -> TOML`, `TOML -> JSON`, `TOML -> YAML`).
2. Invalid syntax in any input format displays a descriptive `.out.err` message including line/column info when provided by the parser.
3. Converting TOML containing local/offset dates or times (`2026-12-07T10:00:00Z`, `2026-12-07T10:00:00+05:00`, `2026-12-07`, `07:32:00`) to JSON or YAML succeeds — serialized explicitly via `TomlDate` kind-aware `toISOString()` (preserving offset/date-only/time-only form), never accidental `Date` coercion — and displays a warning that temporal types were serialized as strings.
4. Converting TOML containing integers `> 9007199254740991` (`Number.MAX_SAFE_INTEGER`) succeeds with lossless preservation: parsed via `{ integersAsBigInt: true }`; TOML/YAML targets emit the exact integer literal; JSON targets emit the exact integer literal as a JSON number with an explicit warning that JavaScript `JSON.parse` consumers may lose precision (round-trip boundary tests: `MAX_SAFE_INTEGER`, `MAX_SAFE_INTEGER ± 1`, `9223372036854775807`, `-9223372036854775808`).
5. Converting YAML containing anchors (`&base`) and aliases (`*base`) succeeds and displays a warning that alias references were expanded into duplicated values.
6. Converting JSON/YAML containing `null` or a root array to TOML displays a clear error explaining that TOML requires a root table and does not support `null`.
7. Unsafe or unknown YAML tags (`!!js/function`, `!!python/object/apply:...`, local `!CustomTag`, `!!binary`) are **rejected** with a controlled error (tag name + line/column only) — verified as distinct test cases, since `schema: 'core'` alone silently drops them.
8. Copy and Download buttons work offline (`Blob` download triggers `converted.json` / `converted.yaml` / `converted.toml`).

## 6. Tests
- `tests/unit/converter.test.ts`: Tests all 6 conversion directions, nested structures, arrays, booleans, numbers, `null` -> TOML error, syntax errors, TOML `TomlDate` warnings (all four kinds), TOML `BigInt` lossless preservation + JSON-target precision warning + boundary cases (`MAX_SAFE_INTEGER`, `±1`, signed 64-bit extremes) + documented default-`parse()` throw behavior, YAML anchor/alias warning, YAML `NaN`/`Infinity` warning via explicit AST detection, **dedicated unsupported-tag rejection tests (`!!js/function`, `!!python/object/apply:os.system`, `!CustomTag`, `!!binary`) asserting a controlled error and no silent tag dropping**, and `fast-check` round-trip invariants on safe JSON-compatible objects.
- `tests/integration/converter.view.test.ts`: Tests format selectors, swap button, warning banner rendering, copy, and download trigger.
- Run: `npm run typecheck && npm run test`.

## 7. Out of Scope
- XML, CSV, or INI format support.

## 8. Deliverables
- `src/tools/converter/converter.core.ts`, `src/tools/converter/converter.view.ts`, updated `src/tools/index.ts`, and passing unit/integration tests.