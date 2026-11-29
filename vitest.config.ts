import { defineConfig } from 'vitest/config';
export default defineConfig({
  resolve: { preserveSymlinks: true },
  server: { fs: { strict: false } },
  test: { include: ['tests/unit/**/*.test.ts'], environment: 'node', pool: 'forks', testTimeout: 30000 },
});
