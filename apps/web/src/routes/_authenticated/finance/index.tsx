import { createFileRoute } from "@tanstack/react-router";
import { FinancePage } from "../../../finance/finance-page.tsx";

export const Route = createFileRoute("/_authenticated/finance/")({
  component: FinancePage,
});
