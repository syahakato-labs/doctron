import { createLogger, normalizeConfig } from "@doctron/core";
import { describe, expect, it } from "vitest";
import { createRspackConfig } from "../src/config";

describe("createRspackConfig", () => {
  it("uses the normalized renderer entry, output, and server settings", () => {
    const config = normalizeConfig("/fixture", {
      entry: { main: "main.ts", preload: "preload.ts", renderer: "src/renderer.ts" },
      output: "dist",
      server: { host: "127.0.0.1", port: 4321 },
    });
    const rspackConfig = createRspackConfig({ config, logger: createLogger() }, [
      {
        name: "index",
        entry: config.entry.renderer.index?.input ?? "",
        template: "/fixture/src/index.html",
        outDir: "/fixture/dist/renderer",
        port: config.server.port,
        mode: "development",
      },
    ]);

    expect(rspackConfig.entry).toEqual({ index: "/fixture/src/renderer.ts" });
    expect(rspackConfig.output?.path).toBe("/fixture/dist/renderer");
    expect(rspackConfig.devServer).toMatchObject({ host: "127.0.0.1", port: 4321 });
  });

  it("creates multiple renderer entries and HTML pages", () => {
    const config = normalizeConfig("/fixture", {
      entry: {
        main: "main.ts",
        preload: "preload.ts",
        renderer: {
          index: { input: "src/index.tsx", template: "src/index.html" },
          settings: { input: "src/settings.tsx", template: "src/settings.html" },
        },
      },
      output: "dist",
    });

    const rspackConfig = createRspackConfig(
      { config, logger: createLogger() },
      Object.entries(config.entry.renderer).map(([name, renderer]) => ({
        name,
        entry: renderer.input,
        template: renderer.template,
        outDir: "/fixture/dist/renderer",
        port: config.server.port,
        mode: "production" as const,
      }))
    );

    expect(rspackConfig.entry).toEqual({
      index: "/fixture/src/index.tsx",
      settings: "/fixture/src/settings.tsx",
    });
    expect(rspackConfig.plugins).toHaveLength(2);
  });
});
