import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { loadConfigFile } from "../src/config/load-config";
import { normalizeConfig } from "../src/config/normalizer/normalize-config";

const temporaryDirectories: string[] = [];

const createTemporaryDirectory = async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "doctron-core-test-"));
  temporaryDirectories.push(directory);
  return directory;
};

afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
});

describe("normalizeConfig", () => {
  it("resolves configured entries and applies server defaults", () => {
    const config = normalizeConfig("/project", {
      entry: {
        main: "src/main.ts",
        preload: { input: "src/preload.ts", output: "build/preload.js" },
        renderer: "src/renderer.ts",
      },
      output: "build",
    });

    expect(config).toEqual({
      rootDir: "/project",
      outputDir: "/project/build",
      entry: {
        main: { input: "/project/src/main.ts" },
        preload: { input: "/project/src/preload.ts", output: "/project/build/preload.js" },
        renderer: {
          index: {
            input: "/project/src/renderer.ts",
          },
        },
      },
      server: { host: "127.0.0.1", port: 3000 },
    });
  });

  it("rejects an invalid server port", () => {
    expect(() =>
      normalizeConfig("/project", {
        entry: { main: "main.ts", preload: "preload.ts", renderer: "renderer.ts" },
        output: "build",
        server: { port: 70000 },
      })
    ).toThrow('"server.port" must be a valid TCP port');
  });

  it("normalizes the single renderer entry to the default main page", () => {
    const config = normalizeConfig("/project", {
      entry: {
        main: "src/main.ts",
        preload: "src/preload.ts",
        renderer: { input: "src/renderer.ts", template: "src/index.html" },
      },
      output: "build",
    });

    expect(config.entry.renderer).toEqual({
      index: {
        input: "/project/src/renderer.ts",
        template: "/project/src/index.html",
      },
    });
  });

  it("normalizes named renderer entries for a multi-page app", () => {
    const config = normalizeConfig("/project", {
      entry: {
        main: "src/main.ts",
        preload: "src/preload.ts",
        renderer: {
          home: { input: "src/home/main.ts", template: "src/home/index.html" },
          settings: { input: "src/settings/main.ts", output: "build/settings.html" },
        },
      },
      output: "build",
    });

    expect(config.entry.renderer).toEqual({
      home: {
        input: "/project/src/home/main.ts",
        template: "/project/src/home/index.html",
      },
      settings: {
        input: "/project/src/settings/main.ts",
        output: "/project/build/settings.html",
      },
    });
  });

  it("rejects an empty multi-page renderer map", () => {
    expect(() =>
      normalizeConfig("/project", {
        entry: { main: "main.ts", preload: "preload.ts", renderer: {} },
        output: "build",
      })
    ).toThrow('"entry.renderer" must contain at least one named entry');
  });
});

describe("loadConfigFile", () => {
  it("loads an ESM TypeScript config using Node type stripping", async () => {
    const directory = await createTemporaryDirectory();
    const configPath = path.join(directory, "doctron.config.mts");
    await writeFile(
      configPath,
      `const config = { output: "build", entry: { main: "src/main.ts", preload: "src/preload.ts", renderer: "src/renderer.ts" } } as const;\nexport default config;\n`
    );

    const loaded = await loadConfigFile(directory);

    expect(loaded.configPath).toBe(configPath);
    expect(loaded.config.entry.main).toBe("src/main.ts");
  });
});
