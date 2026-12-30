import fs from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const pkg = JSON.parse(
  fs.readFileSync(new URL("./package.json", import.meta.url), "utf8")
) as { readonly version: string };

const SKEMA_VERSION = pkg.version || "1.0.0";
const SKEMA_BUILD_DATE = new Date().toISOString().slice(0, 10);

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: {
    "process.env.IS_PREACT": JSON.stringify("false"),
    __SKEMA_VERSION__: JSON.stringify(SKEMA_VERSION),
    __SKEMA_BUILD_DATE__: JSON.stringify(SKEMA_BUILD_DATE),
  },
  resolve: {
    alias: {
      "@": "/src",
    },
  },
  server: {
    port: 5174,
    strictPort: false,
  },
  build: {
    outDir: "dist",
    sourcemap: false,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: "canvas-engine",
              test: /node_modules[\\/]@excalidraw/,
            },
            {
              name: "layout-engine",
              test: /node_modules[\\/]elkjs/,
            },
            {
              name: "math-engine",
              test: /node_modules[\\/]katex/,
            },
            {
              name: "session-auth",
              test: /node_modules[\\/]@?firebase[\\/]auth/,
            },
            {
              name: "board-store",
              test: /node_modules[\\/]@?firebase[\\/](firestore|functions|storage)/,
            },
            {
              name: "runtime-core",
              test: /node_modules[\\/]@?firebase/,
            },
            {
              name: "motion-engine",
              test: /node_modules[\\/]framer-motion/,
            },
            {
              name: "ui-vendor",
              test: /node_modules[\\/](react|react-dom|scheduler|react-router)[\\/]/,
            },
          ],
        },
      },
    },
  },
});
