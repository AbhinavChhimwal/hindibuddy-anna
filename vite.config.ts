import path from "node:path";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
    },
  },
  build: {
    outDir: "bundle",
    emptyOutDir: true,
    target: "es2022",
    rollupOptions: {
      external: [/^\/static\//],
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    css: false,
    include: ["tests/**/*.test.{ts,tsx}"],
  },
});
