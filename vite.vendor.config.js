import { defineConfig } from "vite";

export default defineConfig({
  build: {
    outDir: "src/vendor",
    emptyOutDir: false,
    minify: false,
    lib: {
      entry: "src/kiara-vendor-entry.js",
      formats: ["es"],
      fileName: () => "kiara.js",
    },
  },
});
