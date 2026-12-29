import { createElectronRunner } from "@doctron/core";
import { Option } from "commander";
import type { CommandModule } from "../types";
import { loadProject } from "../utils/project";
import { createProjectAdapters } from "../utils/project-adapters";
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
    const { config, logger, context } = await loadProject();
    const port = options.port ?? config.server.port;
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error("Renderer server port must be a valid TCP port (1-65535).");
    }

    const cliLog = logger.child("cli:dev");
    const electronPath = resolveElectronPath(config.rootDir);
    const { compiler, bundler, mainEntry } = createProjectAdapters(config, {
      mode: "development",
      port,
    });

    const devServer = await bundler.dev(context);

    let stopWatch: (() => Promise<void>) | null = null;
    let shutdownPromise: Promise<void> | undefined;
    let isShuttingDown = false;
    let runner: ReturnType<typeof createElectronRunner> | undefined;

    const shutdown = () => {
      if (shutdownPromise) return shutdownPromise;
      isShuttingDown = true;
      shutdownPromise = (async () => {
        cliLog.info("Menghentikan Doctron dev...");
        try {
          await stopWatch?.();
        } finally {
          try {
            await runner?.stop();
          } finally {
            await devServer.close();
          }
        }
      })();
      return shutdownPromise;
    };

    runner = createElectronRunner({
      electronPath,
      mainEntry,
      cwd: config.rootDir,
      env: { DOCTRON_RENDERER_URL: devServer.url },
      logger,
      onExit: (code, signal) => {
        process.exitCode = code ?? (signal ? 1 : 0);
        if (!isShuttingDown) void shutdown();
      },
    });

    try {
      stopWatch = await compiler.watch(context, (target) => {
        cliLog.info(`${target} berubah, merestart Electron...`);
        void runner?.restart().catch((error: unknown) => {
          cliLog.error("Gagal merestart Electron.", {
            error: error instanceof Error ? error.message : String(error),
          });
        });
      });

      await runner.start();

      process.once("SIGINT", () => void shutdown());
      process.once("SIGTERM", () => void shutdown());
    } catch (error) {
      await shutdown();
      throw error;
    }
  },
};

export default command;
