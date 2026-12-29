import { chmod, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createElectronRunner } from "../src/electron-runner";
import { createLogger } from "../src/logger/create-logger";

describe("createElectronRunner", () => {
  it("rejects start when the Electron binary cannot be spawned", async () => {
    const runner = createElectronRunner({
      electronPath: path.join(tmpdir(), `doctron-missing-electron-${process.pid}`),
      mainEntry: "/fixture/build/main/index.js",
      cwd: "/fixture",
      logger: createLogger(),
    });

    await expect(runner.start()).rejects.toMatchObject({ code: "ENOENT" });
    expect(runner.isRunning()).toBe(false);
  });

  it("passes Electron switches before the main entry and app arguments after it", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "doctron-electron-runner-test-"));
    const electronShim = path.join(directory, "electron");
    const argsFile = path.join(directory, "args.txt");
    let runner: ReturnType<typeof createElectronRunner> | undefined;

    try {
      await writeFile(electronShim, '#!/bin/sh\nprintf \'%s\\n\' "$@" > "$DOCTRON_ARGS_FILE"\nexec sleep 30\n');
      await chmod(electronShim, 0o755);

      runner = createElectronRunner({
        electronPath: electronShim,
        mainEntry: "/fixture/build/main/index.js",
        cwd: directory,
        switches: ["--no-sandbox"],
        args: ["app-argument"],
        env: { DOCTRON_ARGS_FILE: argsFile },
        logger: createLogger(),
      });

      await runner.start();

      let actualArgs = "";
      for (let attempt = 0; attempt < 20; attempt += 1) {
        try {
          actualArgs = await readFile(argsFile, "utf8");
          break;
        } catch {
          await new Promise((resolve) => setTimeout(resolve, 10));
        }
      }

      expect(actualArgs.trim().split("\n")).toEqual(["--no-sandbox", "/fixture/build/main/index.js", "app-argument"]);
    } finally {
      await runner?.stop();
      await rm(directory, { recursive: true, force: true });
    }
  });
});
