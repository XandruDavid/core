import type { QueryClient } from "@tanstack/react-query";
import { BasicIndex, collectionOptions } from "@tanstack/react-db";
import { queryCollectionOptions } from "@tanstack/query-db-collection";
import type { Transaction } from "api/finance/transactions/transaction.contract";
import { apiFetch } from "../../api/api-fetch.ts";

// All the user's transactions, loaded once and kept in sync through TanStack Query. A split
// transaction's parts are nested in it rather than being rows of their own.
export const transactions = collectionOptions(
  "finance.transactions",
  (client) =>
    queryCollectionOptions({
      queryKey: ["finance", "transactions"],
      queryFn: ({ signal }) =>
        apiFetch<Transaction[]>("/finance/transactions", { signal }),
      queryClient: client.requireDependency<QueryClient>("queryClient"),
      getKey: (transaction) => transaction.id,
      // Indexes the fields live queries filter and join on, such as accountId.
      autoIndex: "eager",
      defaultIndexType: BasicIndex,
    }),
);
