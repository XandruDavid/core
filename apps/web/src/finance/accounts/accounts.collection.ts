import type { QueryClient } from "@tanstack/react-query";
import { collectionOptions } from "@tanstack/react-db";
import { queryCollectionOptions } from "@tanstack/query-db-collection";
import type { Account } from "api/finance/accounts/account.contract";
import { apiFetch } from "../../api/api-fetch.ts";

// All the user's accounts, loaded once and kept in sync through TanStack Query.
export const accounts = collectionOptions("finance.accounts", (client) =>
  queryCollectionOptions({
    queryKey: ["finance", "accounts"],
    queryFn: ({ signal }) =>
      apiFetch<Account[]>("/finance/accounts", { signal }),
    queryClient: client.requireDependency<QueryClient>("queryClient"),
    getKey: (account) => account.id,
  }),
);
