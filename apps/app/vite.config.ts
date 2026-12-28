import { fileURLToPath } from "node:url";
import path from "path";

import preact from "@preact/preset-vite";
import { defineConfig } from "vite";
import wasm from "vite-plugin-wasm";

import { automergeAsset } from "../../scripts/automerge-asset.mjs";
import { landingBudget } from "../../scripts/landing-budget.mjs";
import { prerenderColoringBook } from "./prerender.js";

const devHost = process.env.SPLATTERBOARD_DEV_HOST;
const api = "http://127.0.0.1:3030";

export default defineConfig(({ command }) => ({
  base: process.env.VITE_BASE,
  plugins: [
    landingBudget(),
    prerenderColoringBook(command === "build"),
    wasm(),
    preact(),
    {
      name: "shared-automerge-binary",
      apply: "build",
      enforce: "pre",
      resolveId(id) {
        if (
          id === "@automerge/automerge/automerge.wasm" ||
          id === "\0shared-automerge-binary"
        )
          return "\0shared-automerge-binary";
      },
      load(id) {
        if (id !== "\0shared-automerge-binary") return;
        this.emitFile({
          type: "asset",
          fileName: automergeAsset.fileName,
          source: automergeAsset.source,
        });
        return `export default ${JSON.stringify(automergeAsset.url)};`;
      },
    },
  ],
  server: {
    host: devHost ? "127.0.0.1" : "0.0.0.0",
    port: devHost ? 13000 : 3000,
    strictPort: true,
    allowedHosts: devHost ? [devHost] : [],
    proxy: {
      "/api/": api,
      "/healthz": api,
      "/coloring/": api,
      "/sync": { target: api, ws: true },
      "/_bun": {
        ws: true,
        target: "http://127.0.0.1:3001",
        changeOrigin: true,
      },
      "^/draw(?:/|$)": {
        target: "http://127.0.0.1:3001",
        changeOrigin: true,
        rewrite: (requestPath) => requestPath.replace(/^\/draw\/?/, "/") || "/",
      },
    },
  },
  test: {
    environment: "happy-dom",
    globals: true,
    setupFiles: ["./test/setup.ts"],
  },

  resolve: {
    alias: {
      // Match Bun's file import: emit a URL, not an eagerly initialized WASM module.
      "@automerge/automerge/automerge.wasm":
        command === "serve"
          ? `${fileURLToPath(import.meta.resolve("@automerge/automerge/automerge.wasm"))}?url`
          : "\0shared-automerge-binary",
      "@": path.resolve(import.meta.dirname, "./src"),
    },
    dedupe: ["preact"],
  },

  worker: {
    format: "es",
    plugins: () => [wasm()],
  },

  build: {
    target: "esnext",
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            // Keep the shell and Home together; no route discovery round trip.
            { name: "landing", tags: ["$initial"], priority: 10 },
            // WASM-backed account work and read-only drawing inspection should
            // not load for ordinary portal pages. Keep preview dependencies in
            // this lazy group too, avoiding a portal -> renderer -> WASM edge.
            {
              name: "account-runtime",
              priority: 5,
              test: /(?:node_modules\/(?:@automerge|@serenity-kit)\/|packages\/(?:core|renderer-canvas)\/|packages\/splat\/src\/(?:documents\/createLocalSmalldrawRepo\.ts|render\/|shapes\/|tools\/stamps\/imageStampAssets\.ts))/,
            },
            { name: "portal" },
          ],
        },
      },
    },
  },
}));
