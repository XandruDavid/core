import { createFileRoute } from "@tanstack/react-router";
import { accounts } from "../../finance/accounts.collection.ts";
import { categories } from "../../finance/categories.collection.ts";
import { FinancePage } from "../../finance/finance-page.tsx";
import { payees } from "../../finance/payees.collection.ts";
import { transactions } from "../../finance/transactions.collection.ts";

export const Route = createFileRoute("/_authenticated/finance")({
  // Loads the collections before showing the page, so its live queries start out complete.
  loader: ({ context: { dbClient } }) =>
    Promise.all([
      dbClient.collection(accounts).preload(),
      dbClient.collection(transactions).preload(),
      dbClient.collection(payees).preload(),
      dbClient.collection(categories).preload(),
    ]),
  component: FinancePage,
});
