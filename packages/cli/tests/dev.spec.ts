import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createElectronRunner: vi.fn(),
  createProjectAdapters: vi.fn(),
  loadProject: vi.fn(),
  resolveElectronPath: vi.fn(),
  compilerWatch: vi.fn(),
  bundlerDev: vi.fn(),
  stopWatch: vi.fn(),
  closeDevServer: vi.fn(),
  stopElectron: vi.fn(),
  loadConfigFile: vi.fn(),
  isWsl: false,
}));

vi.mock("@doctron/core", () => ({
  createElectronRunner: mocks.createElectronRunner,
  loadConfigFile: mocks.loadConfigFile,
}));
vi.mock("../src/lib/project", () => ({ loadProject: mocks.loadProject }));
vi.mock("../src/lib/project-adapters", () => ({ createProjectAdapters: mocks.createProjectAdapters }));
vi.mock("../src/utils/resolve-electron", () => ({ resolveElectronPath: mocks.resolveElectronPath }));
vi.mock("../src/utils/is-wsl", () => ({
  get isWsl() {
    return mocks.isWsl;
  },
}));

import command from "../src/commands/dev";

describe("dev command startup cleanup", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isWsl = false;

    const logger = {
      child: vi.fn(() => ({ info: vi.fn(), error: vi.fn() })),
    };
    mocks.compilerWatch.mockResolvedValue(mocks.stopWatch);
    mocks.bundlerDev.mockResolvedValue({ url: "http://127.0.0.1:3000", close: mocks.closeDevServer });
    mocks.stopWatch.mockResolvedValue(undefined);
    mocks.closeDevServer.mockResolvedValue(undefined);
    mocks.stopElectron.mockResolvedValue(undefined);

    mocks.loadProject.mockResolvedValue({
      config: {
        rootDir: "/fixture",
        outputDir: "/fixture/build",
        entry: {
          main: { input: "/fixture/src/main.ts" },
          preload: { input: "/fixture/src/preload.ts" },
          renderer: { input: "/fixture/src/renderer.ts" },
        },
        server: { port: 3000, host: "127.0.0.1" },
      },
      context: {},
      logger,
    });
    mocks.resolveElectronPath.mockReturnValue("/fixture/node_modules/.bin/electron");
    mocks.createProjectAdapters.mockReturnValue({
      compiler: { watch: mocks.compilerWatch },
      bundler: { dev: mocks.bundlerDev },
      mainEntry: "/fixture/build/main/index.js",
      rendererFiles: { index: "/fixture/build/renderer/index.html", settings: "/fixture/build/renderer/settings.html" },
    });
    mocks.createElectronRunner.mockReturnValue({
      start: vi.fn().mockRejectedValue(new Error("Electron startup failed")),
      stop: mocks.stopElectron,
      restart: vi.fn(),
    });
  });

  it("stops the watcher, Electron runner, and dev server when Electron startup fails", async () => {
    await expect(command.handler({})).rejects.toThrow("Electron startup failed");

    expect(mocks.stopWatch).toHaveBeenCalledOnce();
    expect(mocks.stopElectron).toHaveBeenCalledOnce();
    expect(mocks.closeDevServer).toHaveBeenCalledOnce();
  });

  it("passes --no-sandbox as an Electron switch when requested", async () => {
    await expect(command.handler({ sandbox: false })).rejects.toThrow("Electron startup failed");

    expect(mocks.createElectronRunner).toHaveBeenCalledWith(
      expect.objectContaining({
        switches: ["--no-sandbox"],
        env: expect.objectContaining({
          NODE_ENV: "development",
          DOCTRON_RENDERER_URL: "http://127.0.0.1:3000/",
          DOCTRON_RENDERER_URLS: JSON.stringify({
            index: "http://127.0.0.1:3000/",
            settings: "http://127.0.0.1:3000/settings.html",
          }),
        }),
      })
    );
  });

  it("passes --no-sandbox automatically in WSL", async () => {
    mocks.isWsl = true;

    await expect(command.handler({})).rejects.toThrow("Electron startup failed");

    expect(mocks.createElectronRunner).toHaveBeenCalledWith(expect.objectContaining({ switches: ["--no-sandbox"] }));
  });
});
