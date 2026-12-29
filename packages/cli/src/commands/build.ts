import { Option } from "commander";
import type { CommandModule } from "../types";
import { loadProject } from "../utils/project";
import { createProjectAdapters } from "../utils/project-adapters";

interface BuildOptions {
  outDir?: string;
}

const command: CommandModule = {
  name: "build",
  description: "Compile main, preload and bundle renderer for production",
  aliases: ["b"],
  options: [new Option("-o, --out-dir <dir>", "Output directory override")],
  handler: async (options: BuildOptions = {}) => {
    const { config, logger, context } = await loadProject();
    const log = logger.child("cli:build");
    const { compiler, bundler, outputDir } = createProjectAdapters(config, {
      mode: "production",
      outputDir: options.outDir,
    });
    const start = performance.now();

    log.info(`Building targets into ${outputDir}...`);
    await Promise.all([compiler.build(context), bundler.build(context)]);

    const elapsedMs = Math.round(performance.now() - start);
    log.info(`Production build completed in ${elapsedMs}ms.`);
  },
};
export default command;
