import type { AdapterContext, BundlerAdapter } from "@doctron/core";
import { rspack } from "@rspack/core";
import { createRspackConfig, type RspackRendererOptions } from "./config.js";
import { startRspackDevServer } from "./dev-server.js";

export interface CreateRspackBundlerOptions {
  resolveRenderer: (ctx: AdapterContext) => RspackRendererOptions | ReadonlyArray<RspackRendererOptions>;
}

export const createRspackBundler = (options: CreateRspackBundlerOptions): BundlerAdapter => ({
  name: "rspack",
  build: async (ctx) => {
    const opts = options.resolveRenderer(ctx);
    const config = createRspackConfig(ctx, opts);
    const compiler = rspack(config);

    await new Promise<void>((resolve, reject) => {
      compiler.run((err, stats) => {
        compiler.close(() => undefined);
        if (err) {
          reject(err);
          return;
        }
        if (stats?.hasErrors()) {
          reject(new Error("Rspack renderer build failed with errors."));
          return;
        }
        resolve();
      });
    });
  },
  dev: (ctx) => startRspackDevServer(ctx, options.resolveRenderer(ctx)),
});
