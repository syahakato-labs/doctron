export interface BaseConfigEntry {
  input: string;
  output?: string;
}

export interface RendererEntry extends BaseConfigEntry {
  template?: string;
}

export interface ConfigEntry {
  main: string | BaseConfigEntry;
  preload: string | BaseConfigEntry;
  renderer: string | RendererEntry | Record<string, RendererEntry>;
}

export interface ServerConfig {
  port?: number;
  host?: string;
}

export interface DoctronConfig {
  entry: ConfigEntry;
  output: string;
  server?: ServerConfig;
}

export interface NormalizedEntry {
  input: string;
  output?: string;
}

export interface NormalizedRendererEntry {
  input: string;
  output?: string;
  template?: string;
}

export interface NormalizedDoctronConfig {
  rootDir: string;
  outputDir: string;
  entry: {
    main: NormalizedEntry;
    preload: NormalizedEntry;
    renderer: Record<string, NormalizedRendererEntry>;
  };
  server: {
    port: number;
    host: string;
  };
}

export interface LoadedDoctronConfig {
  config: DoctronConfig;
  configPath: string | null;
}

export interface LoadConfigOptions {
  loadTypeScript?: (filePath: string, cacheBust?: number) => Promise<DoctronConfig>;
  cacheBust?: number;
}
