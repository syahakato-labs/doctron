import { extname } from "node:path";
import type { AdapterContext } from "@doctron/core";
import type { Options as SwcOptions } from "@swc/core";

export type BuildTarget = "main" | "preload";

export interface SwcTargetOptions {
  target: BuildTarget;
  entry: string;
  outFile: string;
  mode: "development" | "production";
}

export const createSwcOptions = (_ctx: AdapterContext, targetOpts: SwcTargetOptions): SwcOptions => {
  const isDev = targetOpts.mode === "development";
  const sourceExtension = extname(targetOpts.entry);

  return {
    filename: targetOpts.entry,
    sourceMaps: isDev ? "inline" : false,
    module: {
      type: "commonjs",
    },
    jsc: {
      parser: {
        syntax: "typescript",
        tsx: sourceExtension === ".tsx" || sourceExtension === ".jsx",
      },
      target: "es2022",
    },
  };
};
