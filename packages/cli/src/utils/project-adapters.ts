import { basename, dirname, resolve } from "node:path";
import { createRspackBundler } from "@doctron/bundler-rspack";
import { createSwcCompiler } from "@doctron/compiler-swc";
import type { NormalizedDoctronConfig } from "@doctron/core";

export type ProjectMode = "development" | "production";

interface CreateProjectAdaptersOptions {
  mode: ProjectMode;
  port?: number;
  outputDir?: string;
}

export const createProjectAdapters = (config: NormalizedDoctronConfig, options: CreateProjectAdaptersOptions) => {
  const { mode } = options;
  const hasOutputDirOverride = options.outputDir !== undefined;
  const outputDir = resolve(config.rootDir, options.outputDir ?? config.outputDir);
  const mainEntry = hasOutputDirOverride
    ? resolve(outputDir, "main/index.js")
    : (config.entry.main.output ?? resolve(outputDir, "main/index.js"));
  const preloadEntry = hasOutputDirOverride
    ? resolve(outputDir, "preload/index.js")
    : (config.entry.preload.output ?? resolve(outputDir, "preload/index.js"));
  const rendererOutput = !hasOutputDirOverride ? config.entry.renderer.output : undefined;
  const rendererOutputDir = rendererOutput ? dirname(rendererOutput) : resolve(outputDir, "renderer");

  const compiler = createSwcCompiler({
    resolveTargets: () => [
      {
        target: "main",
        entry: config.entry.main.input,
        outFile: mainEntry,
        mode,
      },
      {
        target: "preload",
        entry: config.entry.preload.input,
        outFile: preloadEntry,
        mode,
      },
    ],
  });

  const bundler = createRspackBundler({
    resolveRenderer: () => ({
      entry: config.entry.renderer.input,
      templateHtml: resolve(dirname(config.entry.renderer.input), "index.html"),
      outDir: rendererOutputDir,
      filename: rendererOutput ? basename(rendererOutput) : undefined,
      port: options.port ?? config.server.port,
      mode,
    }),
  });

  return { compiler, bundler, mainEntry, preloadEntry, outputDir, rendererOutputDir };
};
