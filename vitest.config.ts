import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    testTimeout: 30000,
    hookTimeout: 30000,
    coverage: {
      provider: 'v8',
      include: ['src/api-client.ts', 'src/config.ts', 'src/types.ts', 'src/services/*.ts'],
    },
  },
});
