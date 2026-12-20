import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth/minimal";
import { db } from "../database/database.js";
import * as schema from "./auth.schema.js";

// BETTER_AUTH_URL (the API's public URL) and BETTER_AUTH_SECRET are read from the environment.
const { WEB_ORIGIN } = process.env;
if (!WEB_ORIGIN) {
  throw new Error("WEB_ORIGIN must be set (see .env.example)");
}

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: { enabled: true },
  trustedOrigins: [WEB_ORIGIN],
  // Survives redeploys, unlike the default in-memory store.
  rateLimit: { storage: "database" },
  // Railway's edge sets X-Real-IP to the client's address.
  advanced: { ipAddress: { ipAddressHeaders: ["x-real-ip"] } },
});
