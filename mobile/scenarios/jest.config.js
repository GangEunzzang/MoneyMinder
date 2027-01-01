const base = require('../package.json').jest;

module.exports = {
  preset: base.preset,
  rootDir: '..',
  testMatch: ['<rootDir>/scenarios/**/*.scenario.ts'],
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts', '<rootDir>/scenarios/setup.ts'],
  transformIgnorePatterns: base.transformIgnorePatterns,
  reporters: ['default', '<rootDir>/scenarios/threadline-reporter.js'],
  testTimeout: 60_000,
};
