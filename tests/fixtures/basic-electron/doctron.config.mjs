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
      input: "src/renderer/index.ts",
      output: "build/renderer/renderer.js",
    },
  },
  output: "build",
  server: {
    host: "127.0.0.1",
    port: 3000,
  },
};
