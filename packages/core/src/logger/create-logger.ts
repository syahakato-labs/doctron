import type { LogEvent, LogEventInput, Logger, LogLevel, LogListener, ScopedLogger } from "./types.js";

export interface CreateLoggerOptions {
  listeners?: ReadonlyArray<LogListener>;
  now?: () => number;
}

export const createLogger = (options: CreateLoggerOptions = {}): Logger => {
  const listeners = new Set<LogListener>(options.listeners ?? []);
  const now = options.now ?? (() => Date.now());

  const emit = (input: LogEventInput): void => {
    const event: LogEvent = {
      level: input.level,
      scope: input.scope,
      message: input.message,
      timestamp: input.timestamp ?? now(),
      ...(input.meta !== undefined ? { meta: input.meta } : {}),
    };

    for (const listener of listeners) {
      listener(event);
    }
  };

  const subscribe = (listener: LogListener): (() => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  const child = (scope: string): ScopedLogger => {
    const log = (level: LogLevel, message: string, meta?: Record<string, unknown>) => {
      emit({ scope, level, message, meta });
    };

    return {
      debug: (message, meta) => log("debug", message, meta),
      info: (message, meta) => log("info", message, meta),
      warn: (message, meta) => log("warn", message, meta),
      error: (message, meta) => log("error", message, meta),
      emit: (event) => emit({ ...event, scope }),
    };
  };

  return { emit, child, subscribe };
};
