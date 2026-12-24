import { useQuery } from "@tanstack/react-query";
import { useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { CardPage } from "@/components/page.tsx";
import { Button } from "@/components/ui/button.tsx";
import { FieldError } from "@/components/ui/field.tsx";
import { authClient } from "./auth-client.ts";

// Plain-language descriptions of the scopes the API offers MCP clients, listed in
// apps/api/src/auth/auth.ts.
const scopeDescriptions: Record<string, string> = {
  openid: "Confirm who you are",
  profile: "See your name",
  email: "See your email address",
  offline_access: "Stay connected without asking you again",
  "finance:read": "See your accounts and transactions",
  "finance:write": "Change your accounts and transactions",
};

// Better Auth sends you here when an MCP client (e.g. Claude) asks for access. The page URL holds
// the signed authorization request; the auth client attaches it to the consent call.
export function ConsentPage() {
  const { client_id: clientId, scope } = useSearch({
    from: "/_authenticated/consent",
  });
  const scopes = scope.split(" ").filter(Boolean);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  const client = useQuery({
    queryKey: ["oauth-client", clientId],
    queryFn: async () => {
      const { data, error } = await authClient.oauth2.publicClient({
        query: { client_id: clientId },
      });
      if (error) throw new Error(error.message ?? "Unknown application");
      return data;
    },
  });

  async function answer(accept: boolean) {
    setPending(true);
    // On success Better Auth sends the browser back to the client.
    const { error } = await authClient.oauth2.consent({ accept });
    if (error) {
      setPending(false);
      setError(error.message ?? "Something went wrong");
    }
  }

  const name = client.data?.client_name ?? clientId;
  return (
    <CardPage
      title={`Allow ${name} to access your account?`}
      footer={
        <>
          <Button disabled={pending} onClick={() => void answer(true)}>
            Allow
          </Button>
          <Button
            variant="outline"
            disabled={pending}
            onClick={() => void answer(false)}
          >
            Deny
          </Button>
        </>
      }
    >
      <FieldError>{client.error?.message}</FieldError>
      <p>It will be able to:</p>
      <ul className="list-disc pl-5">
        {scopes.map((scope) => (
          <li key={scope}>{scopeDescriptions[scope] ?? scope}</li>
        ))}
      </ul>
      <FieldError>{error}</FieldError>
    </CardPage>
  );
}
