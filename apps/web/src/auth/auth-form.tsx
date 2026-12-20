import { useState, type FormEvent } from "react";
import { authClient } from "./auth-client.ts";

type Mode = "sign-in" | "sign-up";

function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

export function AuthForm() {
  const [mode, setMode] = useState<Mode>("sign-in");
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
    // On success useSession updates and AuthGate shows the app.
    if (result.error) setError(result.error.message ?? "Something went wrong");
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
        <button
          type="button"
          onClick={() => {
            setMode(mode === "sign-in" ? "sign-up" : "sign-in");
            setError(undefined);
          }}
        >
          {mode === "sign-in" ? "Create an account instead" : "Sign in instead"}
        </button>
      </p>
    </main>
  );
}
