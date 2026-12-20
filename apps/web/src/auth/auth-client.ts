import { createAuthClient } from "better-auth/react";

// Sends requests with credentials: "include", so the API's session cookie goes along.
export const authClient = createAuthClient({
  baseURL: import.meta.env.VITE_API_URL,
});
