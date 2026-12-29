import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { DoctronConfig, LoadConfigOptions, LoadedDoctronConfig } from "./types";

export const CONFIG_FILE_NAME = "doctron.config" as const;
export const CONFIG_FILE_EXTENSIONS = [".ts", ".mts", ".mjs", ".js", ".cjs", ".cts"] as const;

const TS_EXTENSIONS = new Set([".ts", ".mts", ".cts"]);

export const getConfigFile = (dir: string, extensions: readonly string[] = CONFIG_FILE_EXTENSIONS): string | null => {
  for (const ext of extensions) {
    const file = path.resolve(dir, `${CONFIG_FILE_NAME}${ext}`);
    if (fs.existsSync(file)) {
      return file;
    }
  }

  return null;
};

const isPackageEsm = (dir: string): boolean => {
  const packageJsonPath = path.resolve(dir, "package.json");
  if (!fs.existsSync(packageJsonPath)) {
    return false;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(fs.readFileSync(packageJsonPath, "utf-8"));
  } catch (err) {
    throw new Error(`Failed to parse package.json at ${packageJsonPath}`, { cause: err });
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error(`Invalid package.json structure at ${packageJsonPath}`);
  }

  return (parsed as { type?: unknown }).type === "module";
};

const unwrapModuleDefault = (mod: unknown, filePath: string): DoctronConfig => {
  const candidate =
    typeof mod === "object" && mod !== null && "default" in mod ? (mod as { default: unknown }).default : mod;

  if (typeof candidate !== "object" || candidate === null || Array.isArray(candidate)) {
    throw new Error(`Config file must export an object: ${filePath}`);
  }

  return candidate as DoctronConfig;
};

const importEsmWithBust = async (filePath: string, cacheBust?: number): Promise<unknown> => {
  const url = new URL(pathToFileURL(filePath).href);
  if (cacheBust !== undefined) {
    url.searchParams.set("t", String(cacheBust));
  }
  return import(url.href);
};

export const loadConfigFile = async (dir: string, options: LoadConfigOptions = {}): Promise<LoadedDoctronConfig> => {
  const rootDir = path.resolve(dir);
  const configPath = getConfigFile(rootDir);

  if (!configPath) {
    return { configPath: null, config: null as unknown as DoctronConfig };
  }

  const ext = path.extname(configPath);

  if (TS_EXTENSIONS.has(ext)) {
    if (!options.loadTypeScript) {
      const imported = await importEsmWithBust(configPath, options.cacheBust);
      return {
        configPath,
        config: unwrapModuleDefault(imported, configPath),
      };
    }

    const raw = await options.loadTypeScript(configPath, options.cacheBust);
    return {
      configPath,
      config: unwrapModuleDefault(raw, configPath),
    };
  }

  const isEsm = ext === ".mjs" || (ext === ".js" && isPackageEsm(rootDir));

  if (isEsm) {
    const imported = await importEsmWithBust(configPath, options.cacheBust);
    return {
      configPath,
      config: unwrapModuleDefault(imported, configPath),
    };
  }

  const require = createRequire(import.meta.url);
  if (options.cacheBust !== undefined) {
    delete require.cache[require.resolve(configPath)];
  }

  const required = require(configPath);
  return {
    configPath,
    config: unwrapModuleDefault(required, configPath),
  };
};
