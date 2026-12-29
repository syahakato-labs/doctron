import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { CommandModule } from "../types";

export const getCommandFiles = (dir: string, ext?: string): string[] => {
  const base = path.resolve(dir);
  const jsModuleExt = new Set([".js", ".mjs"]);
  const ignoredDirectories = new Set([".git", "node_modules"]);
  const files: string[] = [];

  const visit = (directory: string, depth: number): void => {
    if (depth > 2) return;

    const entries = fs.readdirSync(directory, { withFileTypes: true });
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      const filePath = path.join(directory, entry.name);

      if (entry.isDirectory()) {
        if (!ignoredDirectories.has(entry.name)) visit(filePath, depth + 1);
        continue;
      }

      if (entry.isFile() && jsModuleExt.has(path.extname(entry.name))) files.push(filePath);
    }
  };

  visit(base, 0);

  if (ext && jsModuleExt.has(ext)) {
    const priority = [ext, ...[...jsModuleExt].filter((extension) => extension !== ext)];
    const selectedFiles = new Map<string, string>();

    for (const file of files) {
      const extension = path.extname(file);
      const modulePath = file.slice(0, -extension.length);
      const selectedFile = selectedFiles.get(modulePath);

      if (!selectedFile || priority.indexOf(extension) < priority.indexOf(path.extname(selectedFile))) {
        selectedFiles.set(modulePath, file);
      }
    }

    return [...selectedFiles.values()].sort((a, b) => a.localeCompare(b));
  }

  return files;
};

export const getCommandModule = async (file: string): Promise<CommandModule> => {
  const module: { default?: unknown } = await import(pathToFileURL(file).href);
  const defaultExport = module.default;
  const command = isCommandModule(defaultExport)
    ? defaultExport
    : isRecord(defaultExport) && isCommandModule(defaultExport.default)
      ? defaultExport.default
      : undefined;

  if (!command) {
    throw new TypeError(`Can't find command module "${file}" must have a default export.`, {
      cause: new Error("Missing default export"),
    });
  }

  return command;
};

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === "object" && value !== null;
};

const isCommandModule = (value: unknown): value is CommandModule => {
  return isRecord(value) && typeof value.name === "string" && typeof value.handler === "function";
};
