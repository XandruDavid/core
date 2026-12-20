import { createFileRoute } from "@tanstack/react-router";
import { AuthForm } from "../../auth/auth-form.tsx";
import { validateAuthSearch } from "../../auth/auth-search.ts";

export const Route = createFileRoute("/_guest/sign-up")({
  validateSearch: validateAuthSearch,
  component: function SignUp() {
    return <AuthForm mode="sign-up" search={Route.useSearch()} />;
  },
});
