import { drizzle } from "drizzle-orm/node-postgres";

const { DATABASE_URL } = process.env;
if (!DATABASE_URL) {
  throw new Error("DATABASE_URL must be set (see .env.example)");
}

export const db = drizzle(DATABASE_URL);

export type Database = typeof db;
