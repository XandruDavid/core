import { createFileRoute } from "@tanstack/react-router";
import { ConsentPage } from "../../auth/consent-page.tsx";
import { validateConsentSearch } from "../../auth/consent-search.ts";

export const Route = createFileRoute("/_authenticated/consent")({
  validateSearch: validateConsentSearch,
  component: ConsentPage,
});
