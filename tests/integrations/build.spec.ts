import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { cp, mkdtemp, readdir, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";

const repositoryRoot = process.cwd();
const cliBin = path.join(repositoryRoot, "packages/cli/dist/bin.js");
const basicFixture = path.join(repositoryRoot, "tests/fixtures/basic-electron");
const packageNames = ["core", "compiler-swc", "bundler-rspack", "cli"];

const collectExportPaths = (value: unknown): string[] => {
  if (typeof value === "string") return [value];
  if (typeof value !== "object" || value === null || Array.isArray(value)) return [];
  return Object.values(value).flatMap(collectExportPaths);
};

describe("workspace package build outputs", () => {
  it.each(packageNames)("builds resolvable CJS, ESM, types, and bin outputs for @doctron/%s", async (name) => {
    const packageRoot = path.join(repositoryRoot, "packages", name);
    const packageJsonPath = path.join(packageRoot, "package.json");
    const packageJson = JSON.parse(readFileSync(packageJsonPath, "utf8")) as {
      name: string;
      main?: string;
      module?: string;
      types?: string;
      exports?: unknown;
      bin?: Record<string, string>;
    };

    const outputPaths = [
      packageJson.main,
      packageJson.module,
      packageJson.types,
      ...collectExportPaths(packageJson.exports),
      ...Object.values(packageJson.bin ?? {}),
    ].filter((file): file is string => Boolean(file));

    for (const file of new Set(outputPaths)) {
      expect(existsSync(path.join(packageRoot, file)), `${packageJson.name} output is missing: ${file}`).toBe(true);
    }

    const requireFromPackage = createRequire(packageJsonPath);
    expect(requireFromPackage(packageRoot)).toBeDefined();
    const esm = await import(pathToFileURL(path.join(packageRoot, packageJson.module ?? "dist/index.mjs")).href);
    expect(Object.keys(esm).length).toBeGreaterThan(0);
  });

  it("builds configured entries into the --out-dir override", async () => {
    const tempRoot = await mkdtemp(path.join(os.tmpdir(), "doctron-build-integration-"));
    const projectDir = path.join(tempRoot, "app");

    try {
      await cp(basicFixture, projectDir, { recursive: true });
      const result = spawnSync(process.execPath, [cliBin, "build", "--out-dir", "release"], {
        cwd: projectDir,
        encoding: "utf8",
      });

      expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(0);
      expect(existsSync(path.join(projectDir, "release/main/index.js"))).toBe(true);
      expect(existsSync(path.join(projectDir, "release/preload/index.js"))).toBe(true);

      const rendererDir = path.join(projectDir, "release/renderer");
      const rendererFiles = await readdir(rendererDir);
      expect(rendererFiles).toContain("index.html");
      expect(rendererFiles.some((file) => /^renderer\..+\.js$/.test(file))).toBe(true);
      expect(existsSync(path.join(projectDir, "build"))).toBe(false);
    } finally {
      await rm(tempRoot, { recursive: true, force: true });
    }
  });
});
