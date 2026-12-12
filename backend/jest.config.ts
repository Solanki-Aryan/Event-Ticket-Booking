import type { Config } from 'jest';

// The custom reporter runs in the main process, so it needs the Mongo URI here as well.
process.env.MONGODB_URI ??= process.env.TEST_MONGODB_URI ?? 'mongodb://127.0.0.1:27017';

const config: Config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.ts'],
  setupFiles: ['<rootDir>/tests/helpers/env.setup.ts'],
  globalSetup: '<rootDir>/tests/helpers/global-setup.ts',
  globalTeardown: '<rootDir>/tests/helpers/global-teardown.ts',
  testTimeout: 30000,
  reporters: ['default', '<rootDir>/tests/helpers/test-run-reporter.js'],
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/generated/**',
    '!src/server.ts',
    '!src/docs/**',
    '!src/**/*.d.ts',
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text-summary', 'lcov', 'json-summary'],
  coverageThreshold: { global: { statements: 80, branches: 70, functions: 80, lines: 80 } },
};

export default config;
