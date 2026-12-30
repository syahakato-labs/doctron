import path from "node:path";
import type { BaseConfigEntry, DoctronConfig, NormalizedDoctronConfig, NormalizedEntry } from "../types";
import { assertNonEmptyString } from "../validation";
import { normalizeRendererConfig } from "./normalize-renderer-config";

const DEFAULT_SERVER_PORT = 3000;
const DEFAULT_SERVER_HOST = "127.0.0.1";

export const normalizeEntry = (
  rootDir: string,
  entry: string | BaseConfigEntry,
  field: string,
  configPath?: string
): NormalizedEntry => {
  if (typeof entry === "string") {
    const input = assertNonEmptyString(entry, `${field}.input`, configPath);
    return { input: path.resolve(rootDir, input) };
  }

  if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
    const suffix = configPath ? ` (${configPath})` : "";
    throw new Error(`Invalid config: "${field}" must be a string or entry object${suffix}.`);
  }

  const input = assertNonEmptyString(entry.input, `${field}.input`, configPath);
  const output =
    entry.output !== undefined
      ? path.resolve(rootDir, assertNonEmptyString(entry.output, `${field}.output`, configPath))
      : undefined;

  return {
    input: path.resolve(rootDir, input),
    output,
  };
};

export const normalizeConfig = (dir: string, config: DoctronConfig, configPath?: string): NormalizedDoctronConfig => {
  const rootDir = path.resolve(dir);

  if (typeof config !== "object" || config === null || Array.isArray(config)) {
    throw new Error(`Invalid config object${configPath ? ` in ${configPath}` : ""}.`);
  }

  const output = assertNonEmptyString(config.output, "output", configPath);

  if (!config.entry || typeof config.entry !== "object") {
    throw new Error(`Invalid config: "entry" is required${configPath ? ` in ${configPath}` : ""}.`);
  }

  const rawPort = config.server?.port ?? DEFAULT_SERVER_PORT;

  if (!Number.isInteger(rawPort) || rawPort <= 0 || rawPort > 65535) {
    throw new Error(`Invalid config: "server.port" must be a valid TCP port (1-65535).`);
  }

  const rawHost = config.server?.host?.trim() || DEFAULT_SERVER_HOST;

  return {
    rootDir,
    outputDir: path.resolve(rootDir, output),
    entry: {
      main: normalizeEntry(rootDir, config.entry.main, "entry.main", configPath),
      preload: normalizeEntry(rootDir, config.entry.preload, "entry.preload", configPath),
      renderer: normalizeRendererConfig(rootDir, config.entry.renderer, configPath),
    },
    server: {
      port: rawPort,
      host: rawHost,
    },
  };
};
