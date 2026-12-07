# TC-003: PWA Manifest, Local Icons, Workbox Service Worker, and Update UX

- **Task ID:** `TC-003`
- **Title:** PWA Manifest, Local Icons, Workbox Service Worker, and Update UX
- **Priority:** P0 (Blocker — Gate for `CP-3`)
- **Status:** Ready (after `TC-002`)
- **Dependencies:** `TC-002`
- **Related Requirements:** `NFR-OFF-01`, `NFR-OFF-02`, `NFR-OFF-03`, `NFR-OFF-04`, `NFR-OFF-05`, `NFR-SEC-02`
- **Related ADRs:** `ADR-0002`, `ADR-0006`

## 1. Objective
Configure `vite-plugin-pwa` with Workbox `generateSW` (`registerType: 'prompt'`), create local PWA icons and web app manifest, embed the strict Content Security Policy in `index.html`, and implement the terminal update notification banner and live Service Worker/offline status indicator in the shell.

## 2. Context
Per `ADR-0002`, DevTool Kit must precache all static assets on initial online visit and work completely offline thereafter, while prompting the user before applying updates so unsaved inputs in active tools are never wiped by an unexpected reload. Per `ADR-0006`, `index.html` must enforce a strict CSP blocking external network origins.

## 3. Target Areas
- `vite.config.ts` (configure `VitePWA` plugin with `registerType: 'prompt'`, `workbox.globPatterns`, `navigateFallback: '/index.html'`, `cleanupOutdatedCaches: true`, and `manifest` options)
- `public/icons/favicon.svg` (create local SVG icon matching baseline `>_` phosphor design)
- `public/icons/icon-192.png` (create valid 192x192 PNG icon locally)
- `public/icons/icon-512.png` (create valid 512x512 PNG icon locally)
- `public/icons/icon-maskable-512.png` (create valid 512x512 maskable PNG icon locally)
- `index.html` (add CSP `<meta>` tag, `<meta name="theme-color" content="#050705">`, apple-touch-icon, and local favicon link)
- `src/main.ts` & `src/ui/components.ts` (register SW via `virtual:pwa-register`, render `[ UPDATE AVAILABLE — RELOAD ]` banner on `onNeedRefresh`, and update `.statusbar` / `.menu-foot` with live SW/offline status)
- `tests/integration/pwa-shell.test.ts` (create unit/integration tests for update banner and offline/online status indicator)

## 4. Constraints
- All icons and manifest files must be local static assets; zero external icon/font URLs.
- Use `registerType: 'prompt'`, NOT `autoUpdate`.
- Gracefully handle environments where `navigator.serviceWorker` is unavailable without throwing runtime errors.

## 5. Acceptance Criteria
1. `npm run build` outputs `dist/sw.js`, `dist/workbox-*.js`, `dist/manifest.webmanifest`, and `dist/icons/*`.
2. `dist/manifest.webmanifest` is valid JSON specifying `name: "DevTool Kit"`, `short_name: "DevToolKit"`, `start_url: "/"`, `display: "standalone"`, `background_color: "#050705"`, `theme_color: "#050705"`, and local `192x192` + `512x512` icons.
3. `dist/sw.js` precache manifest includes `index.html`, all JS/CSS bundles, and icons.
4. Triggering the `onNeedRefresh` callback displays a visible terminal banner allowing the user to trigger `updateServiceWorker(true)`.
5. `index.html` includes the strict CSP meta policy from `ADR-0006`.

## 6. Tests
- `tests/integration/pwa-shell.test.ts`: Verifies update banner rendering and click handler, online/offline event listeners updating `.statusbar`, and graceful fallback when `navigator.serviceWorker` is undefined.
- Build & inspect: Run `npm run typecheck && npm run test && npm run build` and verify generated `dist/manifest.webmanifest` and `dist/sw.js`.

## 7. Out of Scope
- Implementing `TOOL-01` through `TOOL-06` (`TC-004`–`TC-009`).
- Full Playwright offline browser suite (`TC-010`, though manual `vite preview` verification is encouraged at `CP-3`).

## 8. Deliverables
- Configured `vite.config.ts`, `index.html`, `public/icons/*`, SW update UI in `src/main.ts`, and passing tests.