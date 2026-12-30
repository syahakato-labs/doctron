import { shouldLog } from "./levels.js";
import type {
  CreateLoggerOptions,
  LogEvent,
  LogEventInput,
  Logger,
  LogLevel,
  LogListener,
  ScopedLogger,
} from "./types.js";

const DEFAULT_LEVEL: LogLevel = "debug";

const normalizeScope = (parent: string, child: string): string => {
  const normalized = child.trim();
  if (!normalized) {
    throw new Error("Logger scope cannot be empty");
  }

  return parent ? `${parent}:${normalized}` : normalized;
};

export const createLogger = (options: CreateLoggerOptions = {}): Logger => {
  const listeners = new Set<LogListener>(options.listeners ?? []);

  const now = options.now ?? Date.now;
  const minimumLevel = options.level ?? DEFAULT_LEVEL;

  const pending = new Set<Promise<void>>();

  const handleListenerError = (error: unknown, event: LogEvent, listener: LogListener): void => {
    try {
      options.onListenerError?.(error, event, listener);
    } catch {
      // Error handler must not break the logger.
    }
  };

  const emit = async (input: LogEventInput): Promise<void> => {
    if (!shouldLog(input.level, minimumLevel)) {
      return;
    }

    const event: LogEvent = Object.freeze({
      level: input.level,
      scope: input.scope,
      message: input.message,
      timestamp: input.timestamp ?? now(),
      ...(input.meta !== undefined ? { meta: Object.freeze({ ...input.meta }) } : {}),
    });

    // Snapshot prevents subscription changes
    // from affecting the current dispatch.
    const currentListeners = [...listeners];

    const task = Promise.all(
      currentListeners.map(async (listener) => {
        try {
          await listener(event);
        } catch (error) {
          handleListenerError(error, event, listener);
        }
      })
    ).then(() => undefined);

    pending.add(task);

    try {
      await task;
    } finally {
      pending.delete(task);
    }
  };

  const subscribe = (listener: LogListener): (() => void) => {
    listeners.add(listener);
    let active = true;

    return () => {
      if (!active) return;
      active = false;
      listeners.delete(listener);
    };
  };

  const flush = async (): Promise<void> => {
    while (pending.size > 0) {
      await Promise.all([...pending]);
    }
  };

  const createScopedLogger = (scope: string): ScopedLogger => {
    const log = (level: LogLevel, message: string, meta?: Record<string, unknown>): Promise<void> => {
      return emit({
        level,
        scope,
        message,
        ...(meta !== undefined ? { meta } : {}),
      });
    };

    return {
      scope,
      debug: (message, meta) => log("debug", message, meta),
      info: (message, meta) => log("info", message, meta),
      warn: (message, meta) => log("warn", message, meta),
      error: (message, meta) => log("error", message, meta),
      child: (childScope) => createScopedLogger(normalizeScope(scope, childScope)),
      emit: (event) => {
        return emit({
          ...event,
          scope,
        });
      },
    };
  };

  return {
    emit,
    debug: (message, meta) => {
      return emit({
        level: "debug",
        scope: "root",
        message,
        ...(meta !== undefined ? { meta } : {}),
      });
    },
    info: (message, meta) => {
      return emit({
        level: "info",
        scope: "root",
        message,
        ...(meta !== undefined ? { meta } : {}),
      });
    },
    warn: (message, meta) => {
      return emit({
        level: "warn",
        scope: "root",
        message,
        ...(meta !== undefined ? { meta } : {}),
      });
    },
    error: (message, meta) => {
      return emit({
        level: "error",
        scope: "root",
        message,
        ...(meta !== undefined ? { meta } : {}),
      });
    },
    child: (scope) => createScopedLogger(normalizeScope("", scope)),
    subscribe,
    flush,
  };
};
