import { queryOptions } from "@tanstack/react-query";
import { authClient } from "./auth-client.ts";

// The signed-in session, or null. Route guards read it from the Query cache; signing in or out
// drops it, so the next navigation fetches it again.
export const sessionQuery = queryOptions({
  queryKey: ["session"],
  queryFn: async () => {
    const { data, error } = await authClient.getSession();
    if (error) throw new Error(error.message ?? "Could not load the session");
    return data;
  },
});
