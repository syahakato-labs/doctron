export interface BaseEntry {
  input: string;
  output?: string;
}

export interface ConfigEntry {
  main: string | BaseEntry;
  preload: string | BaseEntry;
  renderer: string | BaseEntry;
}

export interface ConfigServer {
  port?: number;
  host?: string;
}

export interface DoctronConfig {
  entry: ConfigEntry;
  output: string;
  server?: ConfigServer;
}

export interface NormalizedEntry {
  input: string;
  output?: string;
}

export interface NormalizedDoctronConfig {
  rootDir: string;
  outputDir: string;
  entry: {
    main: NormalizedEntry;
    preload: NormalizedEntry;
    renderer: NormalizedEntry;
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
