import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/integrations/**/*.spec.ts"],
    environment: "node",
    testTimeout: 60_000,
    hookTimeout: 15_000,
  },
});
