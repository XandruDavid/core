import { defineConfig } from "drizzle-kit";

const { DATABASE_URL = "" } = process.env;

// Each domain owns its tables in a *.schema.ts file; migrations are generated from all of them.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/**/*.schema.ts",
  out: "./drizzle",
  // Only `pnpm db:studio` connects; generating migrations needs no database.
  dbCredentials: { url: DATABASE_URL },
});
