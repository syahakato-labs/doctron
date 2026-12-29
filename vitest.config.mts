import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["packages/*/src/**/*.spec.ts", "packages/*/tests/**/*.spec.ts"],
    globals: true,
    clearMocks: true,
    restoreMocks: true,
    testTimeout: 10_000,
    hookTimeout: 10_000,
  },
  resolve: {
    tsconfigPaths: true,
  },
});
