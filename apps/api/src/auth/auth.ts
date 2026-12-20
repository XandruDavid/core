import { fetchClientMetadataResource } from "@better-auth/cimd/node";
import { cimd } from "@better-auth/cimd";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { mcp } from "@better-auth/mcp";
import { betterAuth } from "better-auth/minimal";
import { jwt } from "better-auth/plugins";
import { db } from "../database/database.js";
import * as schema from "./auth.schema.js";

// BETTER_AUTH_SECRET is read from the environment.
const { BETTER_AUTH_URL, WEB_ORIGIN } = process.env;
if (!BETTER_AUTH_URL || !WEB_ORIGIN) {
  throw new Error(
    "BETTER_AUTH_URL and WEB_ORIGIN must be set (see .env.example)",
  );
}

// The MCP endpoint. Access tokens issued to MCP clients are valid for this audience only.
export const mcpResource = `${BETTER_AUTH_URL}/mcp`;

// What MCP clients may ask for; each is shown on the consent page. Per domain and action, so a
// client can be allowed to add tasks without reading finances.
export const mcpScopes = ["tasks:read", "tasks:write"] as const;

export const auth = betterAuth({
  baseURL: BETTER_AUTH_URL,
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: { enabled: true },
  trustedOrigins: [WEB_ORIGIN],
  // Survives redeploys, unlike the default in-memory store.
  rateLimit: { storage: "database" },
  // Railway's edge sets X-Real-IP to the client's address.
  advanced: { ipAddress: { ipAddressHeaders: ["x-real-ip"] } },
  // The JWT plugin's session-to-JWT endpoint; only the OAuth flow should issue tokens.
  disabledPaths: ["/token"],
  plugins: [
    // Signs MCP access tokens and publishes the public keys at /api/auth/jwks.
    jwt({ disableSettingJwtHeader: true }),
    // Makes this API the OAuth authorization server for MCP clients such as Claude.
    mcp({
      resource: mcpResource,
      loginPage: `${WEB_ORIGIN}/sign-in`,
      consentPage: `${WEB_ORIGIN}/consent`,
      scopes: ["openid", "profile", "email", "offline_access", ...mcpScopes],
      // Only the user-approved flow and token refresh; no machine-only client_credentials grant.
      grantTypes: ["authorization_code", "refresh_token"],
    }),
    // Clients identify themselves by the URL of a metadata document they host, so they need no
    // registration here. The fetcher refuses private addresses and redirects.
    cimd({ fetchClientMetadataResource, metadataProfile: "mcp-2026-07-28" }),
  ],
});
