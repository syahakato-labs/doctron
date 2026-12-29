import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["packages/*/src/**/*.spec.ts", "packages/*/{test,tests}/**/*.spec.ts"],
    environment: "node",
    clearMocks: true,
    restoreMocks: true,
  },
});
