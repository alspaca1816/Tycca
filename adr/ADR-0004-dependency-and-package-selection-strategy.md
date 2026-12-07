# ADR-0004: Minimal, Audited Pure-ESM Dependency Selection

- **Status:** Accepted
- **Date:** 2026-12-07

## Context
The 6 new tools require parsing and formatting capabilities across JWT, RegExp, Text Diff, YAML, TOML, Cron, and SQL. Every chosen dependency must work completely offline, bundle cleanly as ESM in Vite, have a permissive open-source license, and avoid bloated bundles or security vulnerabilities.

## Problem
Which capabilities should use native browser APIs versus third-party npm packages, and which exact packages provide the best balance of spec compliance, maintenance, bundle size, and offline safety?

## Decision
Use **native browser APIs** wherever sufficient (`TOOL-01` JWT Decoder, `TOOL-02` Regex Tester, JSON parsing/formatting) and adopt **five focused, zero-or-minimal-dependency permissive libraries** for complex grammar/diff tasks:

| Tool | Selected Package | License | Justification & Limitations |
| :--- | :--- | :--- | :--- |
| `TOOL-01` JWT Decoder | **None (Native Web APIs)** | N/A | Base64URL + UTF-8 `TextDecoder` + `JSON.parse` requires ~40 lines of pure TS; avoids third-party supply-chain exposure on sensitive tokens. |
| `TOOL-02` Regex Tester | **None (Native `RegExp` + Web Worker)** | N/A | Must match exact JavaScript ECMAScript `RegExp` semantics as specified; third-party regex engines (e.g., RE2) alter JS semantics (lookbehinds, backreferences). |
| `TOOL-03` Text Diff | `diff` (`jsdiff`) | BSD-3-Clause | Mature, zero-dependency Myers diff implementation with TypeScript types; supports `diffLines` (`ignoreWhitespace`) and `diffWordsWithSpace`. |
| `TOOL-04` Converter (YAML) | `yaml` (`eemeli/yaml`) | ISC | Active, zero-dependency YAML 1.2 parser/serializer; supports the `core` schema, AST node inspection for anchors/aliases and non-finite scalars, and line/column error locations. **Audit note (2026-12-08, verified against `yaml@2.9.1`):** `schema: 'core'` alone does **not** reject unknown/custom tags — it silently drops them (e.g. `!!js/function` resolves to its plain string) and only emits non-fatal `TAG_RESOLVE_FAILED` warnings on `doc.warnings`; explicit rejection logic is required in TC-007 (see `ADR-0006`). |
| `TOOL-04` Converter (TOML) | `smol-toml` | MIT | Active, zero-dependency, TOML v1.0.0 compliant, small footprint (~12 kB); preserves `TomlDate` and `BigInt` (`integersAsBigInt`). **Audit note (2026-12-08, verified against `smol-toml@1.9.1`):** the default `parse()` **throws** `TomlError` ("integer value cannot be represented losslessly") for integers beyond `Number.MAX_SAFE_INTEGER`, so `parse(source, { integersAsBigInt: true })` is mandatory in TC-007; BigInt serialization for JSON targets must be deliberate (see TC-007). |
| `TOOL-05` Cron Explainer | `cronstrue` + custom pre-validator | MIT | Zero runtime dependencies, ESM-compatible human-readable cron descriptions; paired with a custom strict pre-validator to enforce explicit 5-field, 6-field, and Quartz dialects. |
| `TOOL-06` SQL Formatter | `sql-formatter` | MIT | Active, pure-JS ESM formatter supporting `mysql`, `postgresql`, `sqlite`, and `tsql` dialects with configurable indent and keyword casing. |

## Alternatives Considered
1. **`js-yaml` for YAML:** Rejected in favor of `yaml` (`eemeli/yaml`) because `yaml` provides full YAML 1.2 compliance, built-in AST inspection for alias/anchor warnings, and first-class TypeScript types without `@types/*` drift.
2. **`@iarna/toml` for TOML:** Rejected because `@iarna/toml` is unmaintained (archived) and targets TOML v0.5.0 rather than v1.0.0.
3. **`node-sql-parser` for SQL:** Rejected because it builds heavy full AST parsers designed for query rewriting rather than formatting, adding excessive bundle weight when formatting (not execution/validation) is required.

## Consequences
- **Positive:** Total new runtime dependency footprint stays compact (~120–160 kB gzipped combined across all 6 tools), 100% pure ESM, permissive licenses (MIT/ISC/BSD-3-Clause), and offline-bundled.
- **Negative:** Requires thin adapter modules in `*.core.ts` to normalize library error formats and surface format-specific warnings.

## Risks
- Library version updates could alter edge-case formatting output. Mitigated by pinning exact semver ranges in `package.json` and locking `package-lock.json`.

## Implementation Implications
- Install exact approved dependencies in `TC-001` (or per-tool task cards) and prohibit unapproved runtime packages in `AGENTS.md`.

## References
- `docs/ARCHITECTURE.md` Sections 4 and 6
- `task-cards/TC-001-project-scaffolding-and-build-setup.md`