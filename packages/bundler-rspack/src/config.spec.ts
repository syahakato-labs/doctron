import { createLogger, normalizeConfig } from "@doctron/core";
import { describe, expect, it } from "vitest";
import { createRspackConfig } from "./config";

describe("createRspackConfig", () => {
  it("uses the normalized renderer entry, output, and server settings", () => {
    const config = normalizeConfig("/fixture", {
      entry: { main: "main.ts", preload: "preload.ts", renderer: "src/renderer.ts" },
      output: "dist",
      server: { host: "127.0.0.1", port: 4321 },
    });
    const rspackConfig = createRspackConfig(
      { config, logger: createLogger() },
      {
        entry: config.entry.renderer.input,
        templateHtml: "/fixture/src/index.html",
        outDir: "/fixture/dist/renderer",
        port: config.server.port,
        mode: "development",
      }
    );

    expect(rspackConfig.entry).toEqual({ renderer: "/fixture/src/renderer.ts" });
    expect(rspackConfig.output?.path).toBe("/fixture/dist/renderer");
    expect(rspackConfig.devServer).toMatchObject({ host: "127.0.0.1", port: 4321 });
  });
});
