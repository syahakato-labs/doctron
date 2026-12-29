import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

const repositoryRoot = process.cwd();
const cliRoot = path.join(repositoryRoot, "packages/cli");
const cliRequire = createRequire(path.join(cliRoot, "package.json"));
const { getCommandFiles, getCommandModule } = cliRequire("./dist/cli/command-loader.js") as {
  getCommandFiles: (directory: string, extension?: string) => string[];
  getCommandModule: (file: string) => Promise<{ name: string; handler: () => void }>;
};

describe("built CLI command loader", () => {
  it("selects the executable module format and loads its command export", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "doctron-loader-integration-"));
    try {
      const commandsDir = path.join(tempDir, "commands");
      await mkdir(commandsDir, { recursive: true });
      await writeFile(path.join(commandsDir, "sample.js"), "module.exports = {};\n");
      await writeFile(path.join(commandsDir, "sample.mjs"), 'export default { name: "sample", handler: () => {} };\n');

      const files = getCommandFiles(commandsDir, ".mjs");
      expect(files).toEqual([path.join(commandsDir, "sample.mjs")]);
      await expect(getCommandModule(files[0] as string)).resolves.toMatchObject({ name: "sample" });
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it("discovers and runs the built version command from the CLI binary", () => {
    const cliPackage = JSON.parse(readFileSync(path.join(cliRoot, "package.json"), "utf8")) as {
      version: string;
      bin: Record<string, string>;
    };
    const result = spawnSync(process.execPath, [path.join(cliRoot, cliPackage.bin.doctron as string), "version"], {
      cwd: repositoryRoot,
      encoding: "utf8",
    });

    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout.trim()).toBe(cliPackage.version);
  });
});
