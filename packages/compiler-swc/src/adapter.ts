import type { AdapterContext, CompilerAdapter } from "@doctron/core";
import { runSwcBuild, runSwcWatch } from "./compiler";
import type { SwcTargetOptions } from "./options";

export interface CreateSwcCompilerOptions {
  resolveTargets: (ctx: AdapterContext) => ReadonlyArray<SwcTargetOptions>;
}

export const createSwcCompiler = (options: CreateSwcCompilerOptions): CompilerAdapter => ({
  name: "swc",
  build: (ctx) => runSwcBuild(ctx, options.resolveTargets(ctx)),
  watch: (ctx, onRebuild) => runSwcWatch(ctx, options.resolveTargets(ctx), onRebuild),
});
