import { cpSync, createReadStream, existsSync, statSync } from "node:fs";
import { resolve, sep } from "node:path";
import { defineConfig, type Plugin } from "vite";

function contentType(file: string): string {
  if (file.endsWith(".json")) return "application/json; charset=utf-8";
  if (file.endsWith(".css")) return "text/css; charset=utf-8";
  if (file.endsWith(".html")) return "text/html; charset=utf-8";
  if (file.endsWith(".js") || file.endsWith(".mjs")) return "text/javascript; charset=utf-8";
  if (file.endsWith(".svg")) return "image/svg+xml";
  return "application/octet-stream";
}

function archivioPlugin(): Plugin {
  const root = resolve("archivio");
  return {
    name: "archivio-statico",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const raw = req.url?.split("?")[0] ?? "";
        if (!raw.startsWith("/archivio/")) {
          next();
          return;
        }
        let rel = "";
        try {
          rel = decodeURIComponent(raw.slice("/archivio/".length));
        } catch {
          next();
          return;
        }
        const file = resolve(root, rel);
        if (!file.startsWith(root + sep) || !existsSync(file) || !statSync(file).isFile()) {
          next();
          return;
        }
        res.statusCode = 200;
        res.setHeader("Content-Type", contentType(file));
        createReadStream(file).pipe(res);
      });
    },
    closeBundle() {
      cpSync(root, resolve("dist/archivio"), { recursive: true });
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [archivioPlugin()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    assetsInlineLimit: 0,
    rollupOptions: {
      input: {
        main: resolve("index.html"),
        coreografia: resolve("signature/coreografia.html"),
        regia: resolve("signature/regia.html"),
        superficie: resolve("signature/superficie.html"),
      },
    },
  },
});
