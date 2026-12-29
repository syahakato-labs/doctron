import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { getCommandFiles, getCommandModule } from "../src/cli/command-loader";

let temporaryDirectory: string | undefined;

afterEach(async () => {
  if (temporaryDirectory) await rm(temporaryDirectory, { recursive: true, force: true });
  temporaryDirectory = undefined;
});

describe("command loader", () => {
  it("prefers the executable module format for duplicate command files", async () => {
    temporaryDirectory = await mkdtemp(path.join(os.tmpdir(), "doctron-command-test-"));
    await mkdir(path.join(temporaryDirectory, "commands"));
    await writeFile(path.join(temporaryDirectory, "commands/version.js"), "export default {};\n");
    await writeFile(path.join(temporaryDirectory, "commands/version.mjs"), "export default {};\n");

    const files = getCommandFiles(path.join(temporaryDirectory, "commands"), ".mjs");

    expect(files).toEqual([path.join(temporaryDirectory, "commands/version.mjs")]);
  });

  it("loads a command module with a default command export", async () => {
    temporaryDirectory = await mkdtemp(path.join(os.tmpdir(), "doctron-command-test-"));
    const commandPath = path.join(temporaryDirectory, "version.mjs");
    await writeFile(commandPath, `export default { name: "version", handler: () => {} };\n`);

    await expect(getCommandModule(commandPath)).resolves.toMatchObject({ name: "version" });
  });
});
