import { fetchClientMetadataResource } from "@better-auth/cimd/node";
import { cimd } from "@better-auth/cimd";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { mcp } from "@better-auth/mcp";
import { betterAuth } from "better-auth/minimal";
import { jwt } from "better-auth/plugins";
import { db } from "../database/database.ts";
import { env } from "../env.ts";
import * as schema from "./auth.schema.ts";

const { BETTER_AUTH_URL, WEB_ORIGIN } = env;

// The MCP endpoint. Access tokens issued to MCP clients are valid for this audience only.
export const mcpResource = `${BETTER_AUTH_URL}/mcp`;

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
      // What MCP clients may ask for. Each domain adds a read and a write scope, with a description
      // in the web app's consent page; MCP tools require them through scopeChallenge.
      scopes: [
        "openid",
        "profile",
        "email",
        "offline_access",
        "finance:read",
        "finance:write",
      ],
      // Only the user-approved flow and token refresh; no machine-only client_credentials grant.
      grantTypes: ["authorization_code", "refresh_token"],
    }),
    // Clients identify themselves by the URL of a metadata document they host, so they need no
    // registration here. The fetcher refuses private addresses and redirects.
    cimd({ fetchClientMetadataResource, metadataProfile: "mcp-2026-07-28" }),
  ],
});
