import { spawnSync } from "node:child_process";
import { cp, mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

const repositoryRoot = process.cwd();
const cliBin = path.join(repositoryRoot, "packages/cli/dist/bin.js");
const mpaFixture = path.join(repositoryRoot, "tests/fixtures/mpa-electron");

describe("doctron MPA integration", () => {
  it("builds each configured renderer page and its bundle", async () => {
    const tempRoot = await mkdtemp(path.join(os.tmpdir(), "doctron-mpa-integration-"));
    const projectDir = path.join(tempRoot, "app");

    try {
      await cp(mpaFixture, projectDir, { recursive: true });
      const result = spawnSync(process.execPath, [cliBin, "build"], { cwd: projectDir, encoding: "utf8" });

      expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(0);

      const rendererDir = path.join(projectDir, "build/renderer");
      const rendererFiles = await readdir(rendererDir);
      expect(rendererFiles).toContain("index.html");
      expect(rendererFiles).toContain("settings.html");
      expect(rendererFiles.some((file) => /^index\..+\.js$/.test(file))).toBe(true);
      expect(rendererFiles.some((file) => /^settings\..+\.js$/.test(file))).toBe(true);

      const indexHtml = await readFile(path.join(rendererDir, "index.html"), "utf8");
      const settingsHtml = await readFile(path.join(rendererDir, "settings.html"), "utf8");
      expect(indexHtml).toContain("index.");
      expect(settingsHtml).toContain("settings.");
    } finally {
      await rm(tempRoot, { recursive: true, force: true });
    }
  });
});
