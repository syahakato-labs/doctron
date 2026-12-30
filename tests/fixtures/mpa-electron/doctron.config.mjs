export default {
  entry: {
    main: {
      input: "src/main/index.ts",
      output: "build/main/index.js",
    },
    preload: {
      input: "src/preload/index.ts",
      output: "build/preload/index.js",
    },
    renderer: {
      index: {
        input: "src/renderer/index.ts",
        template: "src/renderer/index.html",
      },
      settings: {
        input: "src/renderer/settings.ts",
        template: "src/renderer/settings.html",
      },
    },
  },
  output: "build",
  server: {
    host: "127.0.0.1",
    port: 3000,
  },
};
