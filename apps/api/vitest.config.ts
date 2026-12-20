import { existsSync } from "node:fs";
import { defineConfig } from "vitest/config";

// Load the repo-root env files like `pnpm start` does; the first file loaded wins, so .env
// overrides .env.example.
for (const file of ["../../.env", "../../.env.example"]) {
  const path = new URL(file, import.meta.url);
  if (existsSync(path)) process.loadEnvFile(path);
}

export default defineConfig({
  test: {
    globals: true,
    include: ["src/**/*.spec.ts", "test/**/*.e2e-spec.ts"],
  },
});
