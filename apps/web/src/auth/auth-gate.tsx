import { useEffect, type ReactNode } from "react";
import { authClient } from "./auth-client.ts";

// TEMPORARY: signs every visitor in as this test account, creating it on first use, until the
// real sign-in flow exists. The credentials ship in the public bundle, so anyone who opens the
// app is signed in. Replace this before storing any real data.
const testAccount = {
  name: "Alex",
  email: "alex@test.local",
  password: "testtest",
};

let signingIn: Promise<void> | undefined;

function signInTestAccount(): Promise<void> {
  signingIn ??= (async () => {
    const { error } = await authClient.signIn.email(testAccount);
    if (error?.code === "INVALID_EMAIL_OR_PASSWORD") {
      await authClient.signUp.email(testAccount);
    }
  })().finally(() => {
    signingIn = undefined;
  });
  return signingIn;
}

export function AuthGate({ children }: { children: ReactNode }) {
  const { data: session, isPending } = authClient.useSession();

  useEffect(() => {
    if (!isPending && !session) void signInTestAccount();
  }, [isPending, session]);

  if (!session) return <p>Signing in…</p>;
  return children;
}
