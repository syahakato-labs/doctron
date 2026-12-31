import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createLogger, normalizeConfig } from "@doctron/core";
import { afterEach, describe, expect, it } from "vitest";
import { runSwcBuild } from "../src/compiler";

const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
});

describe("runSwcBuild", () => {
  it("compiles the entry and its transitive local imports", async () => {
    const rootDir = await mkdtemp(path.join(os.tmpdir(), "doctron-swc-test-"));
    temporaryDirectories.push(rootDir);
    await mkdir(path.join(rootDir, "src/main"), { recursive: true });
    await mkdir(path.join(rootDir, "src/shared"), { recursive: true });
    await writeFile(path.join(rootDir, "src/main/index.ts"), 'import { value } from "./nested"; export { value };');
    await writeFile(
      path.join(rootDir, "src/main/nested.ts"),
      'import { shared } from "../shared/value"; export const value = shared;'
    );
    await writeFile(path.join(rootDir, "src/shared/value.ts"), 'export const shared = "compiled";');

    const config = normalizeConfig(rootDir, {
      entry: { main: "src/main/index.ts", preload: "src/preload.ts", renderer: "src/renderer.ts" },
      output: "build",
    });
    await runSwcBuild({ config, logger: createLogger() }, [
      {
        target: "main",
        entry: path.join(rootDir, "src/main/index.ts"),
        outFile: path.join(rootDir, "build/main/index.js"),
        mode: "development",
      },
    ]);

    const entryCode = await readFile(path.join(rootDir, "build/main/index.js"), "utf8");
    const nestedCode = await readFile(path.join(rootDir, "build/main/nested.js"), "utf8");
    const sharedCode = await readFile(path.join(rootDir, "build/shared/value.js"), "utf8");
    expect(entryCode).toContain('require("./nested")');
    expect(nestedCode).toContain('require("../shared/value")');
    expect(sharedCode).toContain('"compiled"');
  });
});
