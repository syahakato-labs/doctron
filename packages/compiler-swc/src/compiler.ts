import { existsSync, watch as fsWatch } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, extname, relative, resolve } from "node:path";
import type { AdapterContext } from "@doctron/core";
import { transform } from "@swc/core";
import { createSwcOptions, type SwcTargetOptions } from "./options";

const SOURCE_EXTENSIONS = [".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs", ".json"];
const LOCAL_REQUIRE = /require\((["'])(\.{1,2}\/[^"']+)\1\)/g;

const outputPathFor = (entry: SwcTargetOptions, sourceFile: string): string => {
  if (resolve(sourceFile) === resolve(entry.entry)) return entry.outFile;
  const outputExtension = extname(sourceFile) === ".json" ? ".json" : ".js";
  const relativePath = relative(dirname(entry.entry), sourceFile);
  return resolve(dirname(entry.outFile), `${relativePath.slice(0, -extname(relativePath).length)}${outputExtension}`);
};

const resolveLocalFile = (importer: string, specifier: string): string | undefined => {
  const base = resolve(dirname(importer), specifier);
  const extension = extname(base);
  const typescriptSubstitutions: Record<string, string[]> = {
    ".js": [".ts", ".tsx"],
    ".jsx": [".tsx"],
    ".mjs": [".mts"],
    ".cjs": [".cts"],
  };
  const candidates = extension
    ? [
        base,
        ...(typescriptSubstitutions[extension] ?? []).map(
          (replacement) => `${base.slice(0, -extension.length)}${replacement}`
        ),
      ]
    : [base, ...SOURCE_EXTENSIONS.map((candidateExtension) => `${base}${candidateExtension}`)];
  if (!extname(base) || !SOURCE_EXTENSIONS.includes(extname(base))) {
    candidates.push(...SOURCE_EXTENSIONS.map((extension) => resolve(base, `index${extension}`)));
  }
  return candidates.find((candidate) => existsSync(candidate));
};

const compileGraph = async (ctx: AdapterContext, options: SwcTargetOptions): Promise<Set<string>> => {
  const log = ctx.logger.child(`compiler-swc:${options.target}`);
  const startedAt = performance.now();
  const pending = [resolve(options.entry)];
  const visited = new Set<string>();

  while (pending.length > 0) {
    const sourceFile = pending.pop();
    if (!sourceFile || visited.has(sourceFile)) continue;
    visited.add(sourceFile);

    if (extname(sourceFile) === ".json") {
      const json = await readFile(sourceFile);
      const outputFile = outputPathFor(options, sourceFile);
      await mkdir(dirname(outputFile), { recursive: true });
      await writeFile(outputFile, json);
      continue;
    }

    const source = await readFile(sourceFile, "utf8");
    const result = await transform(source, createSwcOptions(ctx, { ...options, entry: sourceFile }));
    const outputFile = outputPathFor(options, sourceFile);
    const output = result.code.replace(LOCAL_REQUIRE, (match, quote: string, specifier: string) => {
      const extension = extname(specifier);
      if ([".ts", ".tsx", ".mts", ".cts"].includes(extension)) {
        return `require(${quote}${specifier.slice(0, -extension.length)}.js${quote})`;
      }
      return match;
    });

    await mkdir(dirname(outputFile), { recursive: true });
    await writeFile(outputFile, output, "utf8");

    for (const [, , specifier] of output.matchAll(LOCAL_REQUIRE)) {
      if (!specifier?.startsWith(".")) continue;
      const dependency = resolveLocalFile(sourceFile, specifier);
      if (!dependency) throw new Error(`Cannot resolve local import "${specifier}" from ${sourceFile}.`);
      pending.push(dependency);
    }
  }

  log.info(`Compiled ${options.target} (${visited.size} files) in ${Math.round(performance.now() - startedAt)}ms`);
  return visited;
};

export const runSwcBuild = async (ctx: AdapterContext, targets: ReadonlyArray<SwcTargetOptions>): Promise<void> => {
  for (const target of targets) await compileGraph(ctx, target);
};

export const runSwcWatch = async (
  ctx: AdapterContext,
  targets: ReadonlyArray<SwcTargetOptions>,
  onRebuild: (target: "main" | "preload") => void
): Promise<() => Promise<void>> => {
  const watcherSets = new Map<SwcTargetOptions, Map<string, ReturnType<typeof fsWatch>>>();
  const debounceTimers = new Map<SwcTargetOptions, ReturnType<typeof setTimeout>>();
  const compiling = new Set<SwcTargetOptions>();
  const rerun = new Set<SwcTargetOptions>();
  let closed = false;

  const updateWatchers = (target: SwcTargetOptions, files: Set<string>) => {
    const current = watcherSets.get(target) ?? new Map<string, ReturnType<typeof fsWatch>>();
    for (const [file, watcher] of current) {
      if (!files.has(file)) {
        watcher.close();
        current.delete(file);
      }
    }
    for (const file of files) {
      if (current.has(file)) continue;
      current.set(
        file,
        fsWatch(file, () => schedule(target))
      );
    }
    watcherSets.set(target, current);
  };

  const compileAndNotify = async (target: SwcTargetOptions) => {
    if (compiling.has(target)) {
      rerun.add(target);
      return;
    }
    compiling.add(target);
    try {
      do {
        rerun.delete(target);
        const files = await compileGraph(ctx, target);
        if (closed) return;
        updateWatchers(target, files);
        onRebuild(target.target);
      } while (rerun.has(target) && !closed);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      ctx.logger.child(`compiler-swc:${target.target}`).error(message);
    } finally {
      compiling.delete(target);
    }
  };

  function schedule(target: SwcTargetOptions) {
    if (closed) return;
    const existing = debounceTimers.get(target);
    if (existing) clearTimeout(existing);
    debounceTimers.set(
      target,
      setTimeout(() => {
        debounceTimers.delete(target);
        void compileAndNotify(target);
      }, 120)
    );
  }

  for (const target of targets) {
    const files = await compileGraph(ctx, target);
    updateWatchers(target, files);
  }

  return async () => {
    closed = true;
    for (const timer of debounceTimers.values()) clearTimeout(timer);
    for (const watchers of watcherSets.values()) {
      for (const watcher of watchers.values()) watcher.close();
    }
    watcherSets.clear();
  };
};
