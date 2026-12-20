import { createFileRoute } from "@tanstack/react-router";
import {
  ConsentPage,
  validateConsentSearch,
} from "../../auth/consent-page.tsx";

export const Route = createFileRoute("/_authenticated/consent")({
  validateSearch: validateConsentSearch,
  component: ConsentPage,
});
