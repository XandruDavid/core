import { createFileRoute } from "@tanstack/react-router";
import { AuthForm } from "../../auth/auth-form.tsx";
import { validateAuthSearch } from "../../auth/auth-search.ts";

export const Route = createFileRoute("/_guest/sign-in")({
  validateSearch: validateAuthSearch,
  component: function SignIn() {
    return <AuthForm mode="sign-in" search={Route.useSearch()} />;
  },
});
