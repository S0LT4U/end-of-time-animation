import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Relative base so the built page works from a GitHub Pages sub-folder; output goes to docs/ for Pages.
export default defineConfig({ base: "./", plugins: [react()], build: { outDir: "docs", emptyOutDir: true, chunkSizeWarningLimit: 1500 }, server: { port: 8766, strictPort: true }, preview: { port: 8766, strictPort: true } });
