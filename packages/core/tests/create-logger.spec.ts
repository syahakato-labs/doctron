import { describe, expect, it, vi } from "vitest";
import { createLogger } from "../src/logger/create-logger";

describe("createLogger", () => {
  it("adds child scope and a deterministic timestamp to events", () => {
    const listener = vi.fn();
    const logger = createLogger({ listeners: [listener], now: () => 1234 });

    logger.child("compiler:main").info("compiled", { durationMs: 12 });

    expect(listener).toHaveBeenCalledWith({
      level: "info",
      scope: "compiler:main",
      message: "compiled",
      timestamp: 1234,
      meta: { durationMs: 12 },
    });
  });

  it("stops notifying a listener after unsubscribe", () => {
    const listener = vi.fn();
    const logger = createLogger();
    const unsubscribe = logger.subscribe(listener);

    unsubscribe();
    logger.emit({ level: "warn", scope: "test", message: "ignored" });

    expect(listener).not.toHaveBeenCalled();
  });
});
