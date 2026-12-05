// Two projects so the existing logic tests keep running in plain Node, while React component tests
// (`*.test.jsx`, React Testing Library) get a simulated browser (jsdom) and the jest-dom matchers.
export default {
  projects: [
    {
      displayName: 'unit',
      testEnvironment: 'node',
      testMatch: ['<rootDir>/tests/**/*.test.js'],
    },
    {
      displayName: 'components',
      testEnvironment: 'jsdom',
      testMatch: ['<rootDir>/tests/**/*.test.jsx'],
      setupFilesAfterEnv: ['<rootDir>/tests/setupComponentTests.js'],
    },
  ],
}
