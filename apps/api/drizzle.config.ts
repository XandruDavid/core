import { defineConfig } from "drizzle-kit";

const { DATABASE_URL = "" } = Bun.env;

// Each domain owns its tables in a *.schema.ts file; migrations are generated from all of them.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/**/*.schema.ts",
  out: "./drizzle",
  // Only `bun db:studio` connects; generating migrations needs no database. drizzle-kit can't use
  // Bun's SQL client, so studio connects through the `postgres` dev dependency.
  dbCredentials: { url: DATABASE_URL },
});
