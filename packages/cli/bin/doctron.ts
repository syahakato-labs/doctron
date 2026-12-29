#!/usr/bin/env node
import { CommanderError } from "commander";
import { bootstrap } from "../src/cli/bootstrap";

export const hide = (args: string[]) => {
  const length = 2;
  return args.slice(length);
};

void bootstrap(hide(process.argv)).catch((error: unknown) => {
  if (error instanceof CommanderError) return;
  const message = error instanceof Error ? error.message : String(error);
  console.error(`doctron: ${message}`);
  process.exitCode = 1;
});
