import { createFileRoute } from "@tanstack/react-router";
import { ConsentPage } from "../../auth/consent-page.tsx";

export const Route = createFileRoute("/_authenticated/consent")({
  component: ConsentPage,
});
