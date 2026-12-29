import type { DoctronConfig } from "./types";

export const defineConfig = (config: DoctronConfig): DoctronConfig => config;

export { CONFIG_FILE_EXTENSIONS, CONFIG_FILE_NAME, getConfigFile, loadConfigFile } from "./load-config";
export { normalizeConfig, normalizeEntry } from "./normalize";
export type {
  BaseEntry,
  ConfigEntry,
  ConfigServer,
  DoctronConfig,
  LoadConfigOptions,
  LoadedDoctronConfig,
  NormalizedDoctronConfig,
  NormalizedEntry,
} from "./types";
