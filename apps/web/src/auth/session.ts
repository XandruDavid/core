import { queryOptions } from "@tanstack/react-query";
import { authClient } from "./auth-client.ts";

// The signed-in session, or null. Route guards read it through the Query cache: signing in or out
// drops it, and after staleTime the next navigation asks the API again, so a session that expired
// or was revoked elsewhere sends you to sign in.
export const sessionQuery = queryOptions({
  queryKey: ["session"],
  staleTime: 5 * 60 * 1000,
  queryFn: async () => {
    const { data, error } = await authClient.getSession();
    if (error) throw new Error(error.message ?? "Could not load the session");
    return data;
  },
});
