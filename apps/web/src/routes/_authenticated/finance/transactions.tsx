import { createFileRoute } from "@tanstack/react-router";
import { TransactionsPage } from "../../../finance/transactions-page.tsx";
import { validateTransactionsSearch } from "../../../finance/transactions-search.ts";

export const Route = createFileRoute("/_authenticated/finance/transactions")({
  validateSearch: validateTransactionsSearch,
  component: TransactionsPage,
});
