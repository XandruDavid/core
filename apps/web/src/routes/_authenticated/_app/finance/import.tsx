import { createFileRoute } from "@tanstack/react-router";
import { ImportPage } from "../../../../finance/imports/import-page.tsx";

export const Route = createFileRoute("/_authenticated/_app/finance/import")({
  component: ImportPage,
});
