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
  // Served from the root of its domain. Set BASE_PATH to build for a subpath.
  base: process.env.BASE_PATH ?? "/",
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
