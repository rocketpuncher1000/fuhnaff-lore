import path from "path";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // Start fetching the cards alongside the script instead of after it. Only
    // Vercel builds write lore.json (scripts/db-setup.mjs).
    Boolean(process.env.VERCEL) && {
      name: "preload-lore",
      transformIndexHtml: () => [
        {
          tag: "link",
          attrs: { rel: "preload", href: "/lore.json", as: "fetch", crossorigin: "anonymous" },
          injectTo: "head" as const,
        },
      ],
    },
  ],
  // GitHub Pages serves this project from a /fuhnaff-lore subpath, so it
  // needs that as the base; Vercel (and any other root-domain host) serves
  // from "/". Vercel sets VERCEL=1 during its builds, so this picks the
  // right one automatically. Override with BASE_PATH if neither fits.
  base: process.env.BASE_PATH ?? (process.env.VERCEL ? "/" : "/fuhnaff-lore"),
  // Vercel's image resizer (/_vercel/image, set up in vercel.json) only
  // exists on Vercel deployments, so other builds skip it.
  define: {
    __VERCEL_IMAGES__: JSON.stringify(Boolean(process.env.VERCEL)),
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
