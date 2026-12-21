// Applies pending migrations from apps/api/drizzle. Runs before `bun dev` and as Railway's
// pre-deploy command, so a deploy goes live only once its migrations succeed.
// It reads DATABASE_URL directly rather than through env.ts: the pre-deploy step runs outside the
// app and may not have the rest of its environment (e.g. PORT, which Railway injects at runtime).
import { drizzle } from "drizzle-orm/bun-sql";
import { migrate } from "drizzle-orm/bun-sql/migrator";

const { DATABASE_URL } = Bun.env;
if (!DATABASE_URL) {
  throw new Error("DATABASE_URL must be set (see .env.example)");
}

const db = drizzle(DATABASE_URL);
await migrate(db, {
  migrationsFolder: `${import.meta.dir}/../../drizzle`,
});
await db.$client.close();
