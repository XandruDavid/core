import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Load the repo-root env files; the first file loaded wins, so .env overrides .env.example.
for (const file of ["../../.env", "../../.env.example"]) {
  // A path string, not a URL: Bun's process.loadEnvFile only accepts strings.
  const path = fileURLToPath(new URL(file, import.meta.url));
  if (existsSync(path)) process.loadEnvFile(path);
}

export default defineConfig({
  plugins: [
    // Generates src/routeTree.gen.ts from src/routes/; must come before the React plugin.
    tanstackRouter({ target: "react", autoCodeSplitting: true }),
    react(),
  ],
  server: { port: 3501, strictPort: true },
  preview: { port: 3501, strictPort: true },
});
