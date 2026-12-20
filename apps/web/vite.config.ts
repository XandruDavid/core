import { existsSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Load the repo-root env files; the first file loaded wins, so .env overrides .env.example.
for (const file of ["../../.env", "../../.env.example"]) {
  const path = new URL(file, import.meta.url);
  if (existsSync(path)) process.loadEnvFile(path);
}

export default defineConfig({
  plugins: [react()],
  server: { port: 3501, strictPort: true },
  preview: { port: 3501, strictPort: true },
});
