import fs from "node:fs";
import path from "node:path";
import { Command } from "commander";
import pic from "picocolors";
import { getCommandFiles, getCommandModule } from "./command-loader";

export const bootstrap = async (args: string[]) => {
  const executablePath = process.argv[1] ? fs.realpathSync(process.argv[1]) : process.cwd();
  const executableDirectory = path.dirname(executablePath);
  const files = getCommandFiles(path.join(executableDirectory, "commands"), path.extname(executablePath));
  const commands = files.map(async (file) => await getCommandModule(file));
  const program = new Command("doctron");

  program.showHelpAfterError().exitOverride();

  program.configureHelp({
    styleTitle: (title) => pic.bold(title),
    styleArgumentText: (str) => pic.white(str),
    styleCommandText: (str) => pic.white(str),
    styleDescriptionText: (str) => pic.dim(str),
  });

  program.helpCommand("help [command]", "Show help for command.");
  program.helpOption("-h, --help", "Show help.");

  for (const module of commands) {
    const { name, handler, description, aliases, options } = await module;
    const command = program.command(name);

    for (const option of options ?? []) command.addOption(option);
    if (typeof aliases !== "undefined" && Array.isArray(aliases)) command.aliases(aliases);
    if (description && typeof description !== "undefined") command.description(description);

    command.action(handler);
  }

  program.configureOutput({
    writeOut: (str) => process.stdout.write(str),
    writeErr: (str) => process.stderr.write(str),
    outputError: (str, write) => write(`Doctron CLI ${str}`),
  });

  await program.parseAsync(args, { from: "user" });
};
