import { defineConfig } from 'vitest/config';

export default defineConfig({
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
