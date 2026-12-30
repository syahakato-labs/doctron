import path from "node:path";
import type { ConfigEntry, NormalizedRendererEntry, RendererEntry } from "../types";
import { assertNonEmptyString } from "../validation";

const normalizeRendererEntry = (
  rootDir: string,
  entry: string | RendererEntry,
  field: string,
  configPath?: string
): NormalizedRendererEntry => {
  if (typeof entry === "string") {
    return { input: path.resolve(rootDir, assertNonEmptyString(entry, `${field}.input`, configPath)) };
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
  const template =
    entry.template !== undefined
      ? path.resolve(rootDir, assertNonEmptyString(entry.template, `${field}.template`, configPath))
      : undefined;

  return {
    input: path.resolve(rootDir, input),
    ...(output === undefined ? {} : { output }),
    ...(template === undefined ? {} : { template }),
  };
};

export const normalizeRendererConfig = (
  rootDir: string,
  config: ConfigEntry["renderer"],
  configPath?: string
): Record<string, NormalizedRendererEntry> => {
  if (typeof config === "string") {
    return { index: normalizeRendererEntry(rootDir, config, "entry.renderer", configPath) };
  }

  if (typeof config !== "object" || config === null || Array.isArray(config)) {
    const suffix = configPath ? ` (${configPath})` : "";
    throw new Error(`Invalid config: "entry.renderer" must be an entry or a named entry object${suffix}.`);
  }

  // A renderer entry object is the backwards compatible single page form.
  if (typeof (config as RendererEntry).input === "string") {
    return {
      index: normalizeRendererEntry(rootDir, config as RendererEntry, "entry.renderer", configPath),
    };
  }

  const entries = Object.entries(config);
  if (entries.length === 0) {
    const suffix = configPath ? ` (${configPath})` : "";
    throw new Error(`Invalid config: "entry.renderer" must contain at least one named entry${suffix}.`);
  }

  return Object.fromEntries(
    entries.map(([name, entry]) => {
      const normalizedName = assertNonEmptyString(name, "entry.renderer name", configPath);
      return [normalizedName, normalizeRendererEntry(rootDir, entry, `entry.renderer.${normalizedName}`, configPath)];
    })
  );
};
