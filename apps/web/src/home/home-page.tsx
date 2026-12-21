import { useQuery } from "@tanstack/react-query";
import { Link, useRouteContext } from "@tanstack/react-router";
import { SignOutButton } from "../auth/sign-out-button.tsx";
import { healthQuery } from "../health/health-query.ts";

export function HomePage() {
  const { session } = useRouteContext({ from: "/_authenticated" });
  const health = useQuery(healthQuery);

  return (
    <main>
      <h1>core</h1>
      <p>
        API health:{" "}
        {health.isPending
          ? "checking…"
          : health.isError
            ? `unreachable (${health.error.message})`
            : "ok"}
      </p>
      <p>
        <Link to="/finance">Finance</Link>
      </p>
      <p>
        Signed in as: {session.user.name} <SignOutButton />
      </p>
    </main>
  );
}
