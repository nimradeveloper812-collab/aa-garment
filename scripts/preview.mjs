import { build } from "vite";
import { writeFileSync } from "node:fs";
// Produce an offline demo without embedding the site's actual environment.
const result = await build({
  envFile: false,
  define: {
    "import.meta.env.VITE_SUPABASE_URL": '""',
    "import.meta.env.VITE_SUPABASE_ANON_KEY": '""',
  },
  build: {
    write: false,
    assetsInlineLimit: 150000,
    cssCodeSplit: false,
    rollupOptions: {
      input: "src/main.jsx",
      output: { format: "iife", inlineDynamicImports: true },
    },
  },
});
const files = result.output;
writeFileSync(
  "Admin Preview.html",
  '<!doctype html><html lang="en"><meta charset="utf-8"><title>AA Garments admin preview</title><meta http-equiv="refresh" content="0; url=Preview.html#/admin/products"><a href="Preview.html#/admin/products">Open practice catalogue</a></html>',
);
const css = files.find((f) => f.fileName.endsWith(".css")).source;
const js = files
  .find((f) => f.type === "chunk")
  .code.replace(/<\/script/gi, "<\\/script");
writeFileSync(
  "Preview.html",
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>AA Garments | Offline preview</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>' +
    css +
    '</style></head><body><div id="root"></div><script>' +
    js +
    "</script></body></html>",
);
