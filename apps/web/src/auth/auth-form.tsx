import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { ButtonLink } from "@/components/button-link.tsx";
import { CardPage } from "@/components/page.tsx";
import { Button } from "@/components/ui/button.tsx";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field.tsx";
import { Input } from "@/components/ui/input.tsx";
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

  const title = mode === "sign-in" ? "Sign in" : "Sign up";
  return (
    <CardPage title={title}>
      <form onSubmit={(event) => void submit(event)}>
        <FieldGroup>
          {mode === "sign-up" && (
            <Field>
              <FieldLabel htmlFor="name">Name</FieldLabel>
              <Input id="name" name="name" required autoComplete="name" />
            </Field>
          )}
          <Field>
            <FieldLabel htmlFor="email">Email</FieldLabel>
            <Input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="password">Password</FieldLabel>
            <Input
              id="password"
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete={
                mode === "sign-in" ? "current-password" : "new-password"
              }
            />
          </Field>
          <FieldError>{error}</FieldError>
          <Button type="submit" disabled={pending}>
            {title}
          </Button>
        </FieldGroup>
      </form>
      {mode === "sign-in" ? (
        <ButtonLink variant="link" to="/sign-up" search={search}>
          Create an account instead
        </ButtonLink>
      ) : (
        <ButtonLink variant="link" to="/sign-in" search={search}>
          Sign in instead
        </ButtonLink>
      )}
    </CardPage>
  );
}
