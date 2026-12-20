import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { authClient } from "./auth-client.ts";

export function SignOutButton() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function signOut() {
    await authClient.signOut();
    // Drops every cached query, so no data from this account outlives the session.
    queryClient.clear();
    await navigate({ to: "/sign-in" });
  }

  return (
    <button type="button" onClick={() => void signOut()}>
      Sign out
    </button>
  );
}
