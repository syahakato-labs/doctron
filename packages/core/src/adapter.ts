import type { NormalizedDoctronConfig } from "./config";
import type { Logger } from "./logger/types";

export interface AdapterContext {
  config: NormalizedDoctronConfig;
  logger: Logger;
}

export interface CompilerAdapter {
  readonly name: string;
  build: (ctx: AdapterContext) => Promise<void>;
  watch: (ctx: AdapterContext, onRebuild: (target: "main" | "preload") => void) => Promise<() => Promise<void>>;
}

export interface BundlerAdapter {
  readonly name: string;
  build: (ctx: AdapterContext) => Promise<void>;
  dev: (ctx: AdapterContext) => Promise<{ url: string; close: () => Promise<void> }>;
}
