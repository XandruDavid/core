import { createFileRoute, Outlet } from "@tanstack/react-router";
import { accounts } from "../../finance/accounts.collection.ts";
import { categories } from "../../finance/categories.collection.ts";
import { categoryGroups } from "../../finance/category-groups.collection.ts";
import { transactions } from "../../finance/transactions.collection.ts";

export const Route = createFileRoute("/_authenticated/finance")({
  // Loads the collections before showing a finance page, so its live queries start out complete.
  loader: ({ context: { dbClient } }) =>
    Promise.all([
      dbClient.collection(accounts).preload(),
      dbClient.collection(transactions).preload(),
      dbClient.collection(categories).preload(),
      dbClient.collection(categoryGroups).preload(),
    ]),
  component: Outlet,
});
