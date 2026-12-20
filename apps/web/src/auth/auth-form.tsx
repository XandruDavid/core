import { useQueryClient } from "@tanstack/react-query";
import { Link, useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { authClient } from "./auth-client.ts";
import type { AuthSearch } from "./auth-search.ts";
import { sessionQuery } from "./session.ts";

function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

export function AuthForm({
  mode,
  search,
}: {
  mode: "sign-in" | "sign-up";
  search: AuthSearch;
}) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = field(form, "email");
    const password = field(form, "password");
    setPending(true);
    const result =
      mode === "sign-in"
        ? await authClient.signIn.email({ email, password })
        : await authClient.signUp.email({
            name: field(form, "name"),
            email,
            password,
          });
    setPending(false);
    if (result.error) {
      setError(result.error.message ?? "Something went wrong");
      return;
    }
    queryClient.removeQueries({ queryKey: sessionQuery.queryKey });
    // Signing in during an MCP client's OAuth flow: Better Auth already sends the browser on to
    // the consent page or back to the client.
    if ("redirect" in result.data && result.data.redirect) return;
    router.history.push(search.redirect ?? "/");
  }

  return (
    <main>
      <h1>{mode === "sign-in" ? "Sign in" : "Sign up"}</h1>
      <form onSubmit={(event) => void submit(event)}>
        {mode === "sign-up" && (
          <p>
            <input
              name="name"
              placeholder="Name"
              required
              autoComplete="name"
            />
          </p>
        )}
        <p>
          <input
            name="email"
            type="email"
            placeholder="Email"
            required
            autoComplete="email"
          />
        </p>
        <p>
          <input
            name="password"
            type="password"
            placeholder="Password"
            required
            minLength={8}
            autoComplete={
              mode === "sign-in" ? "current-password" : "new-password"
            }
          />
        </p>
        <button type="submit" disabled={pending}>
          {mode === "sign-in" ? "Sign in" : "Sign up"}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      <p>
        {mode === "sign-in" ? (
          <Link to="/sign-up" search={search}>
            Create an account instead
          </Link>
        ) : (
          <Link to="/sign-in" search={search}>
            Sign in instead
          </Link>
        )}
      </p>
    </main>
  );
}
