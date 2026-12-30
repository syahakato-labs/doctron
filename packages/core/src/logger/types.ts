export const LOG_LEVELS = ["debug", "info", "warn", "error"] as const;
export type LogLevel = (typeof LOG_LEVELS)[number];
export type LogMeta = Record<string, unknown>;

export interface LogEvent {
  readonly level: LogLevel;
  readonly scope: string;
  readonly message: string;
  readonly timestamp: number;
  readonly meta?: Readonly<LogMeta>;
}

export interface LogEventInput {
  level: LogLevel;
  scope: string;
  message: string;
  timestamp?: number;
  meta?: LogMeta;
}

export type LogListener = (event: LogEvent) => void | Promise<void>;

export interface LoggerMethods {
  debug(message: string, meta?: LogMeta): Promise<void>;
  info(message: string, meta?: LogMeta): Promise<void>;
  warn(message: string, meta?: LogMeta): Promise<void>;
  error(message: string, meta?: LogMeta): Promise<void>;
}

export interface ScopedLogger extends LoggerMethods {
  readonly scope: string;
  child(scope: string): ScopedLogger;
  emit(
    event: Omit<LogEventInput, "scope"> & {
      scope?: string;
    }
  ): Promise<void>;
}

export interface Logger extends LoggerMethods {
  emit(event: LogEventInput): Promise<void>;
  child(scope: string): ScopedLogger;
  subscribe(listener: LogListener): () => void;
  flush(): Promise<void>;
}

export interface CreateLoggerOptions {
  listeners?: ReadonlyArray<LogListener>;
  level?: LogLevel;
  now?: () => number;
  onListenerError?: (error: unknown, event: LogEvent, listener: LogListener) => void;
}
