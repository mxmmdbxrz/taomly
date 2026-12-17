import { defineConfig } from 'vitest/config';

// Unit tests for pure TypeScript logic (shared package, i18n, edge-function helpers).
// Database logic is tested separately with pgTAP: `npm run db:test`.
export default defineConfig({
  test: {
    include: [
      'packages/*/src/**/*.test.ts',
      'packages/*/test/**/*.test.ts',
      'supabase/functions/_shared/**/*.test.ts',
    ],
    environment: 'node',
  },
});
