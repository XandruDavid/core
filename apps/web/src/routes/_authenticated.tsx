import { createFileRoute, redirect } from "@tanstack/react-router";
import { sessionQuery } from "../auth/session.ts";

// Every route below needs a session; others are sent to sign in and brought back afterwards.
// This only guards the UI: the API checks the session on every request.
export const Route = createFileRoute("/_authenticated")({
  beforeLoad: async ({ context, location }) => {
    const session = await context.queryClient.ensureQueryData(sessionQuery);
    if (!session) {
      throw redirect({ to: "/sign-in", search: { redirect: location.href } });
    }
    return { session };
  },
});
