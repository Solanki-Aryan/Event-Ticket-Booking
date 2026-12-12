import type { Config } from 'jest';

const config: Config = {
  testEnvironment: 'jsdom',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.tsx', '**/*.test.ts'],
  setupFilesAfterEnv: ['<rootDir>/tests/setup.ts'],
  transform: {
    '^.+\\.tsx?$': [
      'ts-jest',
      { tsconfig: '<rootDir>/tests/tsconfig.json', diagnostics: { exclude: ['**/lib/env.ts'] } },
    ],
  },
  moduleNameMapper: {
    '\\.(css)$': 'identity-obj-proxy',
    // Vite's import.meta.env is not available under Jest.
    '^(\\./|.*/lib/)env$': '<rootDir>/tests/env.mock.ts',
  },
  collectCoverageFrom: ['src/**/*.{ts,tsx}', '!src/main.tsx', '!src/lib/env.ts', '!src/**/*.d.ts'],
  coverageReporters: ['text-summary', 'json-summary'],
  reporters: ['default', '<rootDir>/tests/test-run-reporter.cjs'],
};

export default config;
