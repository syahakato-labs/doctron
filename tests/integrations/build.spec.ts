import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";

const repositoryRoot = process.cwd();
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
});
