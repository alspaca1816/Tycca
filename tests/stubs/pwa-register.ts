/**
 * Vitest-only stand-in for Vite's virtual:pwa-register module. Tests that
 * exercise PWA UI pass their own registration function; this stub merely lets
 * Vitest resolve the dynamic import in the production bootstrap path.
 */
export function registerSW(): (reloadPage?: boolean) => Promise<void> {
  return async () => undefined;
}
