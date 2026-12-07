# ADR-0002: Workbox Precache-First PWA Strategy with Prompted Updates

- **Status:** Accepted
- **Date:** 2026-12-07

## Context
DevTool Kit must operate completely offline after initial installation/caching over a secure context (`https://` or `http://localhost`). Users paste sensitive, unsaved work (tokens, SQL queries, regexes, config snippets) into tool inputs during active sessions.

## Problem
How should static assets be cached for reliable offline execution across all 13 tools while ensuring application updates neither leave users permanently on stale builds nor silently reload the page and destroy active in-memory tool inputs?

## Decision
Use **`vite-plugin-pwa`** with Workbox **`generateSW`** strategy and **`registerType: 'prompt'`**:
1. **Precaching:** Precache all build outputs (`index.html`, JS chunks, `regex.worker-*.js`, CSS, `manifest.webmanifest`, and local SVG/PNG icons) with content-hashed filenames.
2. **Offline Navigation:** Configure `navigateFallback: '/index.html'` so reloads and direct visits work offline.
3. **Cache Invalidation:** Enable `cleanupOutdatedCaches: true` to purge old Workbox caches upon activation.
4. **Controlled Update UX:** Do not call `skipWaiting()` automatically on install. When a new Service Worker reaches the `waiting` state, display a non-intrusive terminal banner (`[ UPDATE AVAILABLE — CLICK TO RELOAD ]`) in the application shell so the user controls when the page reloads.

## Alternatives Considered
1. **`registerType: 'autoUpdate'` (automatic `skipWaiting` + `clients.claim` + reload):** Rejected because an automatic page reload triggered while a developer is editing a SQL query or inspecting a diff would immediately destroy ephemeral in-memory inputs.
2. **Hand-written Service Worker (`public/sw.js`) with manual cache version strings:** Rejected because manually maintaining asset lists and content hashes across split JS chunks and Web Workers is error-prone and frequently leads to partial-cache mismatches offline.

## Consequences
- **Positive:** 100% deterministic offline availability for all tools and workers after first load; atomic cache updates; zero unexpected data loss from mid-session reloads.
- **Negative:** Users must click the update banner (or close all tabs) to activate a newly deployed version.

## Risks
- Service Workers require a secure context (`localhost` or `HTTPS`); opening `dist/index.html` via `file://` cannot register a Service Worker. Documented explicitly in `docs/ARCHITECTURE.md` and `docs/TESTING.md`.

## Implementation Implications
- Provide local PNG icons (`192x192`, `512x512`, `maskable-512x512`) and `manifest.webmanifest` in `public/`.
- Display live Service Worker / network readiness status in `.statusbar`.

## References
- `docs/ARCHITECTURE.md` Section 7
- `task-cards/TC-003-pwa-manifest-service-worker-and-update-ux.md`