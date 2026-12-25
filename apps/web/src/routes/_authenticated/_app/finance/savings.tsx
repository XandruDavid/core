import { createFileRoute } from "@tanstack/react-router";
import { SavingsPage } from "../../../../finance/savings/savings-page.tsx";

export const Route = createFileRoute("/_authenticated/_app/finance/savings")({
  component: SavingsPage,
});
