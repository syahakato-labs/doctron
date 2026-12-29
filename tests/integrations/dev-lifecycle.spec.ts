import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { chmod, cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const fixtureRoot = path.join(root, "tests/fixtures/basic-electron");
const cliBin = path.join(root, "packages/cli/dist/bin.js");

const getFreePort = async (): Promise<number> => {
  const server = net.createServer();
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  return address.port;
};

const waitForOutput = (child: ReturnType<typeof spawn>, readOutput: () => string, expected: string) =>
  new Promise<void>((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timer);
      child.stdout?.off("data", check);
      child.stderr?.off("data", check);
      child.off("close", onClose);
    };
    const check = () => {
      if (!readOutput().includes(expected)) return;
      cleanup();
      resolve();
    };
    const onClose = (code: number | null, signal: NodeJS.Signals | null) => {
      cleanup();
      reject(
        new Error(`CLI exited before ${JSON.stringify(expected)} (code=${code}, signal=${signal}).\n${readOutput()}`)
      );
    };
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error(`Timed out waiting for ${JSON.stringify(expected)}.\n${readOutput()}`));
    }, 30_000);

    child.stdout?.on("data", check);
    child.stderr?.on("data", check);
    child.once("close", onClose);
    check();
  });

describe("doctron dev lifecycle", () => {
  it("builds the fixture, starts the renderer and Electron shim, then shuts down cleanly", async () => {
    const tempRoot = await mkdtemp(path.join(os.tmpdir(), "doctron-dev-integration-"));
    const projectDir = path.join(tempRoot, "app");
    let cli: ReturnType<typeof spawn> | undefined;
    let output = "";

    try {
      await cp(fixtureRoot, projectDir, { recursive: true });
      const port = await getFreePort();
      const configPath = path.join(projectDir, "doctron.config.mjs");
      const config = await readFile(configPath, "utf8");
      await writeFile(configPath, config.replace("port: 3000", `port: ${port}`));

      const electronShim = path.join(projectDir, "node_modules/.bin/electron");
      await mkdir(path.dirname(electronShim), { recursive: true });
      await writeFile(
        electronShim,
        "#!/usr/bin/env node\nconst entry = process.argv[2];\nrequire(entry);\nconsole.log('FIXTURE_ELECTRON_READY:' + entry);\nsetInterval(() => {}, 1000);\n"
      );
      await chmod(electronShim, 0o755);

      const electronPackage = path.join(projectDir, "node_modules/electron");
      await mkdir(electronPackage, { recursive: true });
      await writeFile(
        path.join(electronPackage, "package.json"),
        JSON.stringify({ name: "electron", main: "index.js" })
      );
      await writeFile(
        path.join(electronPackage, "index.js"),
        'module.exports = require("node:path").resolve(__dirname, "../.bin/electron");\n'
      );

      cli = spawn(process.execPath, [cliBin, "dev", "--port", String(port)], {
        cwd: projectDir,
        stdio: ["ignore", "pipe", "pipe"],
      });
      cli.stdout?.setEncoding("utf8");
      cli.stderr?.setEncoding("utf8");
      cli.stdout?.on("data", (chunk: string) => (output += chunk));
      cli.stderr?.on("data", (chunk: string) => (output += chunk));

      await waitForOutput(cli, () => output, "FIXTURE_ELECTRON_READY:");
      await waitForOutput(cli, () => output, "Renderer compiled in ");
      expect(output).toContain(`Dev server listening at http://127.0.0.1:${port}`);
      expect(output).toContain("FIXTURE_MAIN_EXECUTED:hello from the main process");
      expect(output).toMatch(/Renderer compiled in \d+ms/);
      await expect(readFile(path.join(projectDir, "build/preload/bridge-name.js"), "utf8")).resolves.toContain(
        "fixture-bridge"
      );

      cli.kill("SIGINT");
      const close = await new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`CLI did not shut down.\n${output}`)), 10_000);
        cli?.once("close", (code, signal) => {
          clearTimeout(timer);
          resolve({ code, signal });
        });
      });
      expect(close).toEqual({ code: 0, signal: null });
    } finally {
      if (cli && cli.exitCode === null && cli.signalCode === null) {
        await new Promise<void>((resolve) => {
          const timer = setTimeout(() => {
            cli?.kill("SIGKILL");
            resolve();
          }, 3_000);
          cli?.once("close", () => {
            clearTimeout(timer);
            resolve();
          });
          cli?.kill("SIGINT");
        });
      }
      await rm(tempRoot, { recursive: true, force: true });
    }
  }, 45_000);
});
