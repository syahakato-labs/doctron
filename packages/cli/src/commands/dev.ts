import { createElectronRunner } from "@doctron/core";
import { Option } from "commander";
import { loadProject } from "../lib/project";
import { createProjectAdapters } from "../lib/project-adapters";
import type { CommandModule } from "../types";
import { isWsl } from "../utils/is-wsl";
import { resolveElectronPath } from "../utils/resolve-electron";

interface DevOptions {
  port?: number;
  sandbox?: boolean;
}

const command: CommandModule = {
  name: "dev",
  description: "Start Electron app in development mode",
  aliases: ["d"],
  options: [
    new Option("-p, --port <port>", "Renderer dev server port").argParser((val) => Number(val)),
    new Option("--no-sandbox", "Pass --no-sandbox to Electron (useful in WSL/CI)"),
  ],
  handler: async (options: DevOptions) => {
    const { config, logger, context } = await loadProject();
    const port = options.port ?? config.server.port;
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error("Renderer server port must be a valid TCP port (1-65535).");
    }

    const log = logger.child("cli:dev");
    const electronPath = resolveElectronPath(config.rootDir);
    const { compiler, bundler, mainEntry, rendererFiles } = createProjectAdapters(config, {
      mode: "development",
      port,
    });
    const rendererNames = Object.keys(rendererFiles);
    const defaultRendererName = rendererNames.includes("index") ? "index" : rendererNames[0];

    const devServer = await bundler.dev(context);

    let stopWatch: (() => Promise<void>) | null = null;
    let shutdownPromise: Promise<void> | undefined;
    let isShuttingDown = false;
    let runner: ReturnType<typeof createElectronRunner> | undefined;

    const shutdown = () => {
      if (shutdownPromise) return shutdownPromise;
      isShuttingDown = true;
      shutdownPromise = (async () => {
        log.info("Stopping doctron dev...");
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
      switches: options.sandbox === false || isWsl ? ["--no-sandbox"] : [],
      env: {
        NODE_ENV: "development",
        DOCTRON_RENDERER_URL: `${devServer.url}${defaultRendererName && defaultRendererName !== "index" ? `/${defaultRendererName}.html` : "/"}`,
        DOCTRON_RENDERER_URLS: JSON.stringify(
          Object.fromEntries(
            rendererNames.map((name) => [name, `${devServer.url}${name === "index" ? "/" : `/${name}.html`}`])
          )
        ),
      },
      logger,
      onExit: (code, signal) => {
        process.exitCode = code ?? (signal ? 1 : 0);
        if (!isShuttingDown) void shutdown();
      },
    });

    try {
      stopWatch = await compiler.watch(context, (target) => {
        log.info(`${target} changed, restart Electron...`);
        void runner?.restart().catch((error: unknown) => {
          log.error("Failed to restart Electron.", {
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
