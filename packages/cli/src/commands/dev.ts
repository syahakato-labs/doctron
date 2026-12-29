import { basename, dirname, resolve } from "node:path";
import { createRspackBundler } from "@doctron/bundler-rspack";
import { createSwcCompiler } from "@doctron/compiler-swc";
import {
  type AdapterContext,
  createElectronRunner,
  createLogger,
  loadConfigFile,
  normalizeConfig,
} from "@doctron/core";
import { Option } from "commander";
import { createConsoleSink } from "../logger-sink";
import type { CommandModule } from "../types";
import { resolveElectronPath } from "../utils/resolve-electron";

interface DevOptions {
  port?: number;
}

const command: CommandModule = {
  name: "dev",
  description: "Start Electron app in development mode",
  aliases: ["d"],
  options: [new Option("-p, --port <port>", "Renderer dev server port").argParser((val) => Number(val))],
  handler: async (options: DevOptions) => {
    const cwd = process.cwd();
    const rawConfig = await loadConfigFile(cwd);
    if (!rawConfig.configPath) {
      throw new Error("No doctron.config file found in the current project.");
    }
    const config = normalizeConfig(cwd, rawConfig.config, rawConfig.configPath);
    const port = options.port ?? config.server.port;
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error("Renderer server port must be a valid TCP port (1-65535).");
    }

    const logger = createLogger({ listeners: [createConsoleSink()] });
    const cliLog = logger.child("cli:dev");
    const electronPath = resolveElectronPath(cwd);
    const mainEntry = config.entry.main.output ?? resolve(config.outputDir, "main/index.js");
    const preloadEntry = config.entry.preload.output ?? resolve(config.outputDir, "preload/index.js");
    const ctx: AdapterContext = { config, logger };

    const compiler = createSwcCompiler({
      resolveTargets: () => [
        {
          target: "main",
          entry: config.entry.main.input,
          outFile: mainEntry,
          mode: "development",
        },
        {
          target: "preload",
          entry: config.entry.preload.input,
          outFile: preloadEntry,
          mode: "development",
        },
      ],
    });

    const bundler = createRspackBundler({
      resolveRenderer: () => ({
        entry: config.entry.renderer.input,
        templateHtml: resolve(dirname(config.entry.renderer.input), "index.html"),
        outDir: config.entry.renderer.output
          ? dirname(config.entry.renderer.output)
          : resolve(config.outputDir, "renderer"),
        filename: config.entry.renderer.output ? basename(config.entry.renderer.output) : undefined,
        port,
        mode: "development",
      }),
    });

    const devServer = await bundler.dev(ctx);

    let stopWatch: (() => Promise<void>) | null = null;
    let isShuttingDown = false;

    const shutdown = async () => {
      if (isShuttingDown) return;
      isShuttingDown = true;
      cliLog.info("Menghentikan Doctron dev...");

      await stopWatch?.();
      await runner.stop();
      await devServer.close();
    };

    const runner = createElectronRunner({
      electronPath,
      mainEntry,
      cwd,
      env: { DOCTRON_RENDERER_URL: devServer.url },
      logger,
      onExit: (code, signal) => {
        process.exitCode = code ?? (signal ? 1 : 0);
        if (!isShuttingDown) void shutdown();
      },
    });

    stopWatch = await compiler.watch(ctx, (target) => {
      cliLog.info(`${target} berubah, merestart Electron...`);
      void runner.restart();
    });

    await runner.start();

    process.once("SIGINT", () => void shutdown());
    process.once("SIGTERM", () => void shutdown());
  },
};

export default command;
