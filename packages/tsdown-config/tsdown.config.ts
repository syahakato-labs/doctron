import { defineConfig } from "tsdown";

export const config = defineConfig({
  clean: true,
  sourcemap: true,
  minify: false,
  target: "esnext",
  platform: "neutral",
  format: ["esm", "cjs"],
  outDir: "dist",
  outExtensions: ({ format }) => ({
    js: format === "cjs" ? ".js" : ".mjs",
    dts: ".d.ts",
  }),
  tsconfig: true,
  checks: {
    bundlerTimings: false,
  },
  dts: {
    cjsDefault: false,
  },
  outputOptions: {
    exports: "named",
  },
});
