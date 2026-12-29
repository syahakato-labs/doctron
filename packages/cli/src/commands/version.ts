import type { CommandModule } from "../types";

export declare const __CLI_VERSION__: string;
const DOCTRON_CLI_VERSION = __CLI_VERSION__;

const command: CommandModule = {
  name: "version",
  description: "Print the Doctron CLI version.",
  handler: () => {
    console.info(DOCTRON_CLI_VERSION);
  },
};

export default command;
