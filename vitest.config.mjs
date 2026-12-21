import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/daw/**/*.test.mjs'],
    testTimeout: 45000,
    hookTimeout: 30000,
    fileParallelism: false,
  },
});
