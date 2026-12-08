import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const pwaRegisterStub = fileURLToPath(new URL('./tests/stubs/pwa-register.ts', import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      'virtual:pwa-register': pwaRegisterStub,
    },
  },
  test: {
    environment: 'node',
    css: true,
    include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/**/*.ts'],
      exclude: ['src/main.ts'],
      thresholds: {
        'src/tools/**/*.core.ts': {
          lines: 90,
          branches: 90,
        },
        'src/core/**/*.ts': {
          lines: 85,
        },
      },
    },
  },
});
