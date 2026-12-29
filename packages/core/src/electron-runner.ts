import { type ChildProcess, spawn } from "node:child_process";
import type { Logger } from "./logger/types.js";

export interface ElectronRunnerOptions {
  electronPath: string;
  mainEntry: string;
  cwd: string;
  env?: Record<string, string | undefined>;
  args?: string[];
  logger: Logger;
  onExit?: (code: number | null, signal: NodeJS.Signals | null) => void;
}

export interface ElectronRunner {
  start: () => Promise<void>;
  restart: () => Promise<void>;
  stop: () => Promise<void>;
  isRunning: () => boolean;
}

export const createElectronRunner = (options: ElectronRunnerOptions): ElectronRunner => {
  const { electronPath, mainEntry, cwd, env, args = [], logger, onExit } = options;

  let child: ChildProcess | null = null;
  let isRestarting = false;
  let isStopping = false;
  let restartPromise: Promise<void> | null = null;

  const pipeout = (proc: ChildProcess) => {
    proc.stdout?.on("data", (chunk: Buffer) => {
      const message = chunk.toString().trim();
      if (message) {
        logger.emit({ scope: "electron", level: "info", message });
      }
    });

    proc.stderr?.on("data", (chunk: Buffer) => {
      const message = chunk.toString().trim();
      if (message) {
        logger.emit({ scope: "electron", level: "error", message });
      }
    });
  };

  const waitForExit = (proc: ChildProcess, timeoutMs = 5000): Promise<void> => {
    return new Promise((resolve) => {
      if (proc.exitCode !== null || proc.signalCode !== null) {
        resolve();
        return;
      }

      const timer = setTimeout(() => {
        if (proc.exitCode === null) {
          logger.emit({
            scope: "runner",
            level: "warn",
            message: "Electron did not exit in time, forcing a kill (SIGKILL)...",
          });
          proc.kill("SIGKILL");
        }
        const forceTimer = setTimeout(resolve, 1000);
        proc.once("close", () => clearTimeout(forceTimer));
      }, timeoutMs);

      proc.once("close", () => {
        clearTimeout(timer);
        resolve();
      });

      if (proc.exitCode !== null || proc.signalCode !== null) {
        clearTimeout(timer);
        resolve();
      }
    });
  };

  const start = async (): Promise<void> => {
    if (child && child.exitCode === null) {
      return;
    }

    isStopping = false;
    logger.emit({
      scope: "runner",
      level: "info",
      message: `Running Electron (${mainEntry})...`,
    });

    const proc = spawn(electronPath, [mainEntry, ...args], {
      cwd,
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, ...env },
    });

    child = proc;
    pipeout(proc);

    proc.once("error", (err) => {
      logger.emit({
        scope: "runner",
        level: "error",
        message: `Failed to run Electron: ${err.message}`,
      });
      child = null;
    });

    proc.once("exit", (code, signal) => {
      if (child === proc) {
        child = null;
      }

      if (!isRestarting && !isStopping) {
        logger.emit({
          scope: "runner",
          level: "info",
          message: `Electron process stopped (code: ${code}, signal: ${signal}).`,
        });
        onExit?.(code, signal);
      }
    });
  };

  const stop = async (): Promise<void> => {
    if (!child) return;

    isStopping = true;
    const proc = child;
    child = null;

    proc.kill("SIGTERM");
    await waitForExit(proc);
    isStopping = false;
  };

  const restart = (): Promise<void> => {
    if (restartPromise) return restartPromise;
    restartPromise = (async () => {
      isRestarting = true;
      logger.emit({ scope: "runner", level: "info", message: "Restarting Electron..." });

      try {
        if (child) {
          const proc = child;
          child = null;
          proc.kill("SIGTERM");
          await waitForExit(proc);
        }
        await start();
      } finally {
        isRestarting = false;
        restartPromise = null;
      }
    })();
    return restartPromise;
  };

  const isRunning = (): boolean => {
    return child !== null && child.exitCode === null;
  };

  return { start, restart, stop, isRunning };
};
