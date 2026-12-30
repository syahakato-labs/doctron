import type { LogEvent, LogListener } from "@doctron/core";
import pc from "picocolors";

const LEVEL_CONFIG = {
  debug: {
    label: "DEBUG",
    color: pc.gray,
    write: (line: string, meta?: unknown) => (meta === undefined ? console.debug(line) : console.debug(line, meta)),
  },
  info: {
    label: "INFO",
    color: pc.cyan,
    write: (line: string, meta?: unknown) => (meta === undefined ? console.info(line) : console.info(line, meta)),
  },
  warn: {
    label: "WARN",
    color: pc.yellow,
    write: (line: string, meta?: unknown) => (meta === undefined ? console.warn(line) : console.warn(line, meta)),
  },
  error: {
    label: "ERROR",
    color: pc.red,
    write: (line: string, meta?: unknown) => (meta === undefined ? console.error(line) : console.error(line, meta)),
  },
} as const;

export interface ConsoleSinkOptions {
  timestamp?: boolean;
}

export const createConsoleSink = (options: ConsoleSinkOptions = {}): LogListener => {
  return (event: LogEvent): void => {
    const config = LEVEL_CONFIG[event.level];

    const prefix = config.color(`[${config.label}]`);
    const scope = pc.dim(`[${event.scope}]`);
    const timestamp = options.timestamp ? pc.dim(`[${new Date(event.timestamp).toISOString()}]`) : "";
    const line = [timestamp, prefix, scope, event.message].filter(Boolean).join(" ");

    config.write(line, event.meta);
  };
};
