import { type AdapterContext, createLogger, loadConfigFile, normalizeConfig } from "@doctron/core";
import { createConsoleSink } from "../utils/console-sink";

export const loadProject = async (rootDir = process.cwd()) => {
  const loaded = await loadConfigFile(rootDir);
  if (!loaded.configPath) {
    throw new Error("No doctron.config file found in the current project.");
  }

  const config = normalizeConfig(rootDir, loaded.config, loaded.configPath);
  const logger = createLogger({ listeners: [createConsoleSink()] });
  const context: AdapterContext = { config, logger };

  return { config, logger, context };
};
