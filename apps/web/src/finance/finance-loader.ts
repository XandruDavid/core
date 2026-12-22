import type { DbClient } from "@tanstack/react-db";
import { accounts } from "./accounts/accounts.collection.ts";
import { categories } from "./categories/categories.collection.ts";
import { categoryGroups } from "./categories/category-groups.collection.ts";
import { transactions } from "./transactions/transactions.collection.ts";

// Loads every finance collection, so the pages' live queries start out complete.
export const loadFinance = (dbClient: DbClient) =>
  Promise.all([
    dbClient.collection(accounts).preload(),
    dbClient.collection(transactions).preload(),
    dbClient.collection(categories).preload(),
    dbClient.collection(categoryGroups).preload(),
  ]);
