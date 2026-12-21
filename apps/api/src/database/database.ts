import { drizzle } from "drizzle-orm/bun-sql";
import { env } from "../env.ts";

export const db = drizzle(env.DATABASE_URL);

export type Database = typeof db;
