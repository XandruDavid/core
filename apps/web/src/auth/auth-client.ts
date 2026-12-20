import { oauthProviderClient } from "@better-auth/oauth-provider/client";
import { createAuthClient } from "better-auth/react";

// Sends requests with credentials: "include", so the API's session cookie goes along.
export const authClient = createAuthClient({
  baseURL: import.meta.env.VITE_API_URL,
  // During an MCP client's OAuth flow, attaches the signed authorization request from the page
  // URL to sign-in and consent calls, so the API can continue the flow afterwards.
  plugins: [oauthProviderClient()],
});
