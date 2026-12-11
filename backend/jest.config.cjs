module.exports = {
  testEnvironment: "node",
  setupFiles: ["<rootDir>/test/setup-env.ts"],
  testMatch: ["<rootDir>/test/**/*.test.ts"],
  transform: {
    "^.+\\.ts$": ["ts-jest", { tsconfig: "tsconfig.json" }],
  },
  collectCoverageFrom: [
    "src/**/*.ts",
    "!src/server.ts",
    "!src/generated/**",
  ],
};
