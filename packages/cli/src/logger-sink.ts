import type { LogEvent } from "@doctron/core";

const LEVEL_PREFIX: Record<LogEvent["level"], string> = {
  debug: "[DEBUG]",
  info: "[INFO]",
  warn: "[WARN]",
  error: "[ERROR]",
};

export const createConsoleSink = () => {
  return (event: LogEvent): void => {
    const prefix = `${LEVEL_PREFIX[event.level]} [${event.scope}]`;
    const line = `${prefix} ${event.message}`;

    if (event.level === "error") {
      console.error(line);
      return;
    }
    if (event.level === "warn") {
      console.warn(line);
      return;
    }
    console.log(line);
  };
};
