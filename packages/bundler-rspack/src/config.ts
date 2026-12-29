import type { AdapterContext } from "@doctron/core";
import type { Configuration } from "@rspack/core";
import { HtmlRspackPlugin } from "@rspack/core";

export interface RspackRendererOptions {
  entry: string;
  templateHtml: string;
  outDir: string;
  filename?: string;
  port: number;
  mode: "development" | "production";
}

export const createRspackConfig = (_ctx: AdapterContext, opts: RspackRendererOptions): Configuration => {
  const isDev = opts.mode === "development";

  return {
    mode: opts.mode,
    entry: {
      renderer: opts.entry,
    },
    output: {
      path: opts.outDir,
      filename: opts.filename ?? (isDev ? "[name].js" : "[name].[contenthash:8].js"),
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
    plugins: [
      new HtmlRspackPlugin({
        template: opts.templateHtml,
      }),
    ],
    devServer: {
      port: opts.port,
      host: _ctx.config.server.host,
      hot: true,
    },
  };
};
