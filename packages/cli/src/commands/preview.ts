import { createElectronRunner } from "@doctron/core";
import { Option } from "commander";
import { loadProject } from "../lib/project";
import { createProjectAdapters } from "../lib/project-adapters";
import type { CommandModule } from "../types";
import { isWsl } from "../utils/is-wsl";
import { resolveElectronPath } from "../utils/resolve-electron";

interface PreviewOptions {
  outDir?: string;
  sandbox?: boolean;
}

const command: CommandModule = {
  name: "preview",
  aliases: ["p"],
  options: [
    new Option("-o, --out-dir <dir>", "Build output directory"),
    new Option("--no-sandbox", "Pass --no-sandbox to Electron (useful in WSL/CI)"),
  ],
  handler: async (options: PreviewOptions) => {
    const { config, logger } = await loadProject();

    const log = logger.child("cli:preview");

    const electronPath = resolveElectronPath(config.rootDir);
    const { mainEntry, outputDir, rendererFiles } = createProjectAdapters(config, {
      mode: "production",
      outputDir: options.outDir,
    });

    const rendererIndex = rendererFiles.index ?? Object.values(rendererFiles)[0];
    if (!rendererIndex) throw new Error("Doctron config must define at least one renderer entry.");

    let isShuttingDown = false;
    let shutdownPromise: Promise<void> | undefined;
    let resolveDone!: () => void;

    const donePromise = new Promise<void>((resolveDoneFn) => {
      resolveDone = resolveDoneFn;
    });

    const runner = createElectronRunner({
      electronPath,
      mainEntry,
      cwd: config.rootDir,
      switches: options.sandbox === false || isWsl ? ["--no-sandbox"] : [],
      env: {
        NODE_ENV: "production",
        DOCTRON_RENDERER_FILE: rendererIndex,
        DOCTRON_RENDERER_FILES: JSON.stringify(rendererFiles),
      },
      logger,
      onExit: (code, signal) => {
        process.exitCode = code ?? (signal ? 1 : 0);
        if (!isShuttingDown) {
          isShuttingDown = true;
          resolveDone();
        }
      },
    });

    const shutdown = () => {
      if (shutdownPromise) return shutdownPromise;
      isShuttingDown = true;
      shutdownPromise = (async () => {
        log.info("Stopping Electron preview...");
        try {
          await runner.stop();
        } finally {
          resolveDone();
        }
      })();
      return shutdownPromise;
    };

    const onSigint = () => {
      process.exitCode = 130;
      void shutdown().catch((error: unknown) => {
        log.error("Failed to stop Electron preview.", {
          error: error instanceof Error ? error.message : String(error),
        });
      });
    };
    const onSigterm = () => {
      process.exitCode = 143;
      void shutdown().catch((error: unknown) => {
        log.error("Failed to stop Electron preview.", {
          error: error instanceof Error ? error.message : String(error),
        });
      });
    };
    process.once("SIGINT", onSigint);
    process.once("SIGTERM", onSigterm);

    try {
      log.info(`Starting preview from ${outputDir}...`);
      await runner.start();
      await donePromise;
    } catch (error) {
      await shutdown().catch((shutdownError: unknown) => {
        log.error("Failed to stop Electron preview.", {
          error: shutdownError instanceof Error ? shutdownError.message : String(shutdownError),
        });
      });
      throw error;
    } finally {
      process.off("SIGINT", onSigint);
      process.off("SIGTERM", onSigterm);
    }
  },
};

export default command;
