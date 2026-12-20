import { createFileRoute, redirect } from "@tanstack/react-router";
import { sessionQuery } from "../auth/session.ts";

// Pages for signed-out visitors; signed-in users go straight to the app.
export const Route = createFileRoute("/_guest")({
  beforeLoad: async ({ context }) => {
    const session = await context.queryClient.ensureQueryData(sessionQuery);
    if (session) throw redirect({ to: "/" });
  },
});
