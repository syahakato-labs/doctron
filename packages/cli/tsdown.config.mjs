import fs from "node:fs";
import path from "node:path";
import { config as base } from "@doctron/tsdown-config";
import { mergeConfig as merge } from "tsdown";

const packageJson = path.resolve(process.cwd(), "package.json");
const packageJsonFile = fs.readFileSync(packageJson, "utf-8");
const { version } = JSON.parse(packageJsonFile);

const config = merge(base, {
  entry: {
    index: "src/index.ts",
    bin: "bin/doctron.ts",
    "commands/*": "src/commands/*",
    "cli/*": "src/cli/*",
  },
  platform: "node",
  format: ["cjs", "esm"],
  minify: true,
  dts: {
    entry: ["src/index.ts"],
  },
  deps: {
    onlyBundle: false,
  },
  define: {
    __CLI_VERSION__: JSON.stringify(version),
  },
  tsconfig: true,
});

export default config;
