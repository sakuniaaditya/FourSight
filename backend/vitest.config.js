import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
    env: {
      NODE_ENV: 'test',
      APP_MODE: 'local',
      LOCAL_PERSIST: 'false',
      SEED_ON_START: 'false',
      JWT_SECRET: 'test-secret-not-for-production-use-0123456789',
      LOG_LEVEL: 'silent',
    },
    testTimeout: 20000,
  },
});
