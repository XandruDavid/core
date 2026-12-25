import { createFileRoute } from "@tanstack/react-router";
import { TransactionsPage } from "../../../../finance/transactions/transactions-page.tsx";
import { validateTransactionsSearch } from "../../../../finance/transactions/transactions-search.ts";

export const Route = createFileRoute(
  "/_authenticated/_app/finance/transactions",
)({
  validateSearch: validateTransactionsSearch,
  component: TransactionsPage,
});
