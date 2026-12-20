import type { ReactNode } from "react";
import { authClient } from "./auth-client.ts";
import { AuthForm } from "./auth-form.tsx";

// Shows the sign-in form until there is a session.
export function AuthGate({ children }: { children: ReactNode }) {
  const { data: session, isPending, isRefetching } = authClient.useSession();

  // Hide everything only during the first check. Better Auth re-checks the session whenever the
  // window regains focus and marks a signed-out session as pending meanwhile; unmounting the
  // form then would reset it.
  if (isPending && !isRefetching) return null;
  if (!session) return <AuthForm />;
  return children;
}
