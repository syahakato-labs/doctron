import type { Option } from "commander";

export type MaybePromise<T> = Promise<T> | T;

export type CommandHandler<TArgs extends unknown[] = any[]> = (...args: TArgs) => Promise<void> | void;

export interface CommandModule<TArgs extends unknown[] = any[]> {
  name: string;
  description?: string;
  aliases?: string[];
  options?: Option[];
  handler: CommandHandler<TArgs>;
}
