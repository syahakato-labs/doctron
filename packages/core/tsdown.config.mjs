import { config as base } from "@doctron/tsdown-config";
import { mergeConfig as merge } from "tsdown";

const config = merge(base, {
  entry: {
    index: "src/index.ts",
    "config/index": "src/config/index.ts",
  },
  platform: "node",
  format: ["cjs", "esm"],
  minify: true,
  dts: true,
  deps: {
    onlyBundle: false,
  },
  tsconfig: true,
});

export default config;
