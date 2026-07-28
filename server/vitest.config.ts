import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Env vars needed for the config/env.ts boot validation during tests.
    // The real DB connection in integration tests uses an in-memory server, not MONGODB_URI.
    env: {
      NODE_ENV: 'test',
      MONGODB_URI: 'mongodb://127.0.0.1:27017/trackly-test-placeholder',
      JWT_ACCESS_SECRET: 'test-access-secret-0123456789abcdef',
      JWT_REFRESH_SECRET: 'test-refresh-secret-0123456789abcdef',
    },
    // mongodb-memory-server may download a binary on first run.
    testTimeout: 30000,
    hookTimeout: 60000,
  },
});
