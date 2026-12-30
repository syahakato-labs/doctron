import path from "node:path";
import type { AdapterContext } from "@doctron/core";
import type { Configuration, EntryDescription } from "@rspack/core";
import { HtmlRspackPlugin } from "@rspack/core";

export interface RspackRendererOptions {
  /** Page name. `index` is emitted at the renderer root. */
  name?: string;
  entry: string;
  /** Optional absolute or output-relative JavaScript bundle path. */
  output?: string;
  /** Optional HTML template path. */
  template?: string;
  /** Legacy aliases retained for existing bundler consumers. */
  templateHtml?: string;
  filename?: string;
  outDir: string;
  port: number;
  mode: "development" | "production";
}

export const getRendererHtmlFilename = (name: string): string => (name === "index" ? "index.html" : `${name}.html`);

export const createRspackConfig = (
  ctx: AdapterContext,
  rendererOptions: RspackRendererOptions | ReadonlyArray<RspackRendererOptions>
): Configuration => {
  const pages = Array.isArray(rendererOptions) ? rendererOptions : [rendererOptions];
  const firstPage = pages[0];
  if (!firstPage) throw new Error("Rspack requires at least one renderer entry.");

  const isDev = firstPage.mode === "development";
  const entries: Record<string, string | EntryDescription> = {};
  const plugins = [];

  for (const [index, page] of pages.entries()) {
    const name = page.name ?? (pages.length === 1 ? "renderer" : `renderer-${index + 1}`);
    const outputFilename = page.filename ?? (page.output ? path.relative(page.outDir, page.output) : undefined);
    entries[name] = outputFilename ? { import: page.entry, filename: outputFilename } : page.entry;
    plugins.push(
      new HtmlRspackPlugin({
        ...((page.template ?? page.templateHtml) ? { template: page.template ?? page.templateHtml } : {}),
        filename: getRendererHtmlFilename(name),
        chunks: [name],
      })
    );
  }

  return {
    mode: firstPage.mode,
    entry: entries,
    output: {
      path: firstPage.outDir,
      filename: isDev ? "[name].js" : "[name].[contenthash:16].js",
      clean: !isDev,
    },
    resolve: {
      extensions: [".ts", ".tsx", ".js", ".jsx", ".json"],
    },
    module: {
      rules: [
        {
          test: /\.(ts|tsx)$/,
          loader: "builtin:swc-loader",
          options: {
            jsc: {
              parser: { syntax: "typescript", tsx: true },
              transform: {
                react: {
                  runtime: "automatic",
                  development: isDev,
                  refresh: isDev,
                },
              },
            },
          },
          type: "javascript/auto",
        },
        {
          test: /\.css$/,
          type: "css",
        },
      ],
    },
    plugins,
    devServer: {
      port: firstPage.port,
      host: ctx.config.server.host,
      hot: true,
    },
  };
};
