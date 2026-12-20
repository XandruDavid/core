// Applies pending migrations from apps/api/drizzle. Runs before `pnpm dev` and as Railway's
// pre-deploy command, so a deploy goes live only once its migrations succeed.
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { db } from "./database.js";

await migrate(db, {
  migrationsFolder: new URL("../../drizzle", import.meta.url).pathname,
});
await db.$client.end();
