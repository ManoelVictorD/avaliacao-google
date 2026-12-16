import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary"],
      include: ["src/**/*.ts"],
      exclude: ["src/__tests__/**", "src/scripts/**", "src/index.ts"],
      thresholds: { lines: 74, functions: 69, branches: 53, statements: 70 },
    },
    
    environment: "node",
    include: ["src/__tests__/**/*.test.ts"],
    testTimeout: 90_000,
    hookTimeout: 30_000,
  },
});
