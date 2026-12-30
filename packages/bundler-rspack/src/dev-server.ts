import type { AdapterContext } from "@doctron/core";
import { rspack } from "@rspack/core";
import { RspackDevServer } from "@rspack/dev-server";
import { createRspackConfig, type RspackRendererOptions } from "./config.js";

export const startRspackDevServer = async (
  ctx: AdapterContext,
  opts: RspackRendererOptions | ReadonlyArray<RspackRendererOptions>
): Promise<{ url: string; close: () => Promise<void> }> => {
  const log = ctx.logger.child("bundler-rspack");
  const config = createRspackConfig(ctx, opts);
  const compiler = rspack(config);
  const firstPage = Array.isArray(opts) ? opts[0] : opts;
  if (!firstPage) throw new Error("Rspack requires at least one renderer entry.");

  compiler.hooks.done.tap("DoctronRspackLogger", (stats) => {
    if (stats.hasErrors()) {
      const info = stats.toJson({ all: false, errors: true });
      for (const err of info.errors ?? []) {
        log.error(err.message);
      }
      return;
    }

    if (isValidNumber(stats.startTime) && isValidNumber(stats.endTime)) {
      log.info(`Renderer compiled in ${stats.endTime - stats.startTime}ms`);
    }
  });

  const server = new RspackDevServer(config.devServer || {}, compiler);
  await server.start();

  const host = ctx.config.server.host === "0.0.0.0" ? "localhost" : ctx.config.server.host;
  const url = `http://${host}:${firstPage.port}`;
  log.info(`Dev server listening at ${url}`);

  return {
    url,
    close: async () => {
      await server.stop();
    },
  };
};

const isValidNumber = (number: number | undefined | null): number is number => {
  return typeof number === "number" && Number.isFinite(number);
};
