import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  root: path.resolve(import.meta.dirname, '..'),
  test: {
    include: ['tests/e2e/**/*.test.js'],
    environment: 'node',
    env: {
      NODE_ENV: 'test',
      APP_MODE: 'local',
      LOCAL_PERSIST: 'false',
      SEED_ON_START: 'false',
      JWT_SECRET: 'e2e-test-secret-not-for-production-0123456789',
      LOG_LEVEL: 'silent',
    },
    testTimeout: 30000,
  },
});
