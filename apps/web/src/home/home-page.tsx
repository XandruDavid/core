import { useQuery } from "@tanstack/react-query";
import { useRouteContext } from "@tanstack/react-router";
import { ButtonLink } from "@/components/button-link.tsx";
import { CardPage } from "@/components/page.tsx";
import { SignOutButton } from "../auth/sign-out-button.tsx";
import { healthQuery } from "../health/health-query.ts";

export function HomePage() {
  const { session } = useRouteContext({ from: "/_authenticated" });
  const health = useQuery(healthQuery);

  return (
    <CardPage
      title="core"
      footer={
        <>
          <ButtonLink to="/finance">Finance</ButtonLink>
          <SignOutButton />
        </>
      }
    >
      <p>
        API health:{" "}
        {health.isPending
          ? "checking…"
          : health.isError
            ? `unreachable (${health.error.message})`
            : "ok"}
      </p>
      <p>Signed in as: {session.user.name}</p>
    </CardPage>
  );
}
