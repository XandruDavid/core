import { tanstackRouter } from "@tanstack/router-plugin/vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    // Generates src/routeTree.gen.ts from src/routes/; must come before the React plugin.
    tanstackRouter({ target: "react", autoCodeSplitting: true }),
    react(),
    tailwindcss(),
  ],
  // Resolves the "@/" alias from tsconfig.app.json.
  resolve: { tsconfigPaths: true },
  server: { port: 3501, strictPort: true },
  preview: { port: 3501, strictPort: true },
});
