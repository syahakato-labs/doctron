import { beforeEach, describe, expect, it, vi } from "vitest";

interface PreviewRunnerOptions {
  switches?: string[];
  env?: Record<string, string | undefined>;
  onExit?: (code: number | null, signal: NodeJS.Signals | null) => void;
}

const mocks = vi.hoisted(() => ({
  createElectronRunner: vi.fn(),
  createProjectAdapters: vi.fn(),
  loadProject: vi.fn(),
  resolveElectronPath: vi.fn(),
  runnerStop: vi.fn(),
  isWsl: false,
}));

vi.mock("@doctron/core", () => ({ createElectronRunner: mocks.createElectronRunner }));
vi.mock("../src/lib/project", () => ({ loadProject: mocks.loadProject }));
vi.mock("../src/lib/project-adapters", () => ({ createProjectAdapters: mocks.createProjectAdapters }));
vi.mock("../src/utils/resolve-electron", () => ({ resolveElectronPath: mocks.resolveElectronPath }));
vi.mock("../src/utils/is-wsl", () => ({
  get isWsl() {
    return mocks.isWsl;
  },
}));

import command from "../src/commands/preview";

describe("preview command", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isWsl = false;

    const logger = {
      child: vi.fn(() => ({ info: vi.fn() })),
    };

    mocks.loadProject.mockResolvedValue({
      config: { rootDir: "/fixture" },
      logger,
    });
    mocks.resolveElectronPath.mockReturnValue("/fixture/node_modules/.bin/electron");
    mocks.createProjectAdapters.mockReturnValue({
      mainEntry: "/fixture/build/main/index.js",
      outputDir: "/fixture/build",
      rendererFiles: {
        index: "/fixture/custom-renderer/index.html",
        settings: "/fixture/custom-renderer/settings.html",
      },
    });
    mocks.createElectronRunner.mockImplementation((options: PreviewRunnerOptions) => ({
      start: vi.fn(async () => options.onExit?.(2, null)),
      stop: mocks.runnerStop,
    }));
    mocks.runnerStop.mockResolvedValue(undefined);
  });

  it("passes the sandbox flag and configured renderer output to Electron", async () => {
    const originalExitCode = process.exitCode;
    try {
      await command.handler({ sandbox: false });

      const runnerOptions = mocks.createElectronRunner.mock.calls[0]?.[0] as PreviewRunnerOptions;
      expect(runnerOptions.switches).toEqual(["--no-sandbox"]);
      expect(runnerOptions.env?.NODE_ENV).toBe("production");
      expect(runnerOptions.env?.DOCTRON_RENDERER_FILE).toBe("/fixture/custom-renderer/index.html");
      expect(runnerOptions.env?.DOCTRON_RENDERER_FILES).toBe(
        JSON.stringify({
          index: "/fixture/custom-renderer/index.html",
          settings: "/fixture/custom-renderer/settings.html",
        })
      );
      expect(process.exitCode).toBe(2);
    } finally {
      process.exitCode = originalExitCode;
    }
  });

  it("does not disable the sandbox by default outside WSL", async () => {
    const originalExitCode = process.exitCode;
    try {
      await command.handler({});

      const runnerOptions = mocks.createElectronRunner.mock.calls[0]?.[0] as PreviewRunnerOptions;
      expect(runnerOptions.switches).toEqual([]);
    } finally {
      process.exitCode = originalExitCode;
    }
  });

  it("passes --no-sandbox automatically in WSL", async () => {
    mocks.isWsl = true;
    const originalExitCode = process.exitCode;
    try {
      await command.handler({});

      const runnerOptions = mocks.createElectronRunner.mock.calls[0]?.[0] as PreviewRunnerOptions;
      expect(runnerOptions.switches).toEqual(["--no-sandbox"]);
    } finally {
      process.exitCode = originalExitCode;
    }
  });

  it("stops the runner and rejects when Electron cannot start", async () => {
    mocks.createElectronRunner.mockImplementation(() => ({
      start: vi.fn().mockRejectedValue(new Error("Electron spawn failed")),
      stop: mocks.runnerStop,
    }));

    await expect(command.handler({})).rejects.toThrow("Electron spawn failed");
    expect(mocks.runnerStop).toHaveBeenCalledOnce();
  });
});
