export type LogLevel = "debug" | "info" | "warn" | "error";

export interface LogEvent {
  level: LogLevel;
  scope: string;
  message: string;
  timestamp: number;
  meta?: Record<string, unknown>;
}

export type LogEventInput = Omit<LogEvent, "timestamp"> & {
  timestamp?: number;
};

export type LogListener = (event: LogEvent) => void;

export interface Logger {
  emit: (event: LogEventInput) => void;
  child: (scope: string) => ScopedLogger;
  subscribe: (listener: LogListener) => () => void;
}

export interface ScopedLogger {
  debug: (message: string, meta?: Record<string, unknown>) => void;
  info: (message: string, meta?: Record<string, unknown>) => void;
  warn: (message: string, meta?: Record<string, unknown>) => void;
  error: (message: string, meta?: Record<string, unknown>) => void;
  emit: (event: Omit<LogEventInput, "scope">) => void;
}
