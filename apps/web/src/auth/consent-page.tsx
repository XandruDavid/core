import { useQuery } from "@tanstack/react-query";
import { useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { authClient } from "./auth-client.ts";

// Plain-language descriptions of the scopes the API offers MCP clients.
const scopeDescriptions: Record<string, string> = {
  openid: "Confirm who you are",
  profile: "See your name",
  email: "See your email address",
  offline_access: "Stay connected without asking you again",
  "tasks:read": "Read your tasks",
  "tasks:write": "Create and change your tasks",
};

export interface ConsentSearch {
  client_id: string;
  scope: string;
}

// The parts of the authorization request this page displays. The rest of the URL stays as is: the
// auth client reads the whole signed request from it.
export function validateConsentSearch(
  search: Record<string, unknown>,
): ConsentSearch {
  const { client_id, scope } = search;
  return {
    client_id: typeof client_id === "string" ? client_id : "",
    scope: typeof scope === "string" ? scope : "",
  };
}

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
    <main>
      <h1>Allow {name} to access your account?</h1>
      {client.isError && <p role="alert">{client.error.message}</p>}
      <p>It will be able to:</p>
      <ul>
        {scopes.map((scope) => (
          <li key={scope}>{scopeDescriptions[scope] ?? scope}</li>
        ))}
      </ul>
      <button
        type="button"
        disabled={pending}
        onClick={() => void answer(true)}
      >
        Allow
      </button>{" "}
      <button
        type="button"
        disabled={pending}
        onClick={() => void answer(false)}
      >
        Deny
      </button>
      {error && <p role="alert">{error}</p>}
    </main>
  );
}
