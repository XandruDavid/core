import type { QueryClient } from "@tanstack/react-query";
import { collectionOptions } from "@tanstack/react-db";
import { queryCollectionOptions } from "@tanstack/query-db-collection";
import type { Payee } from "api/finance/payees/payee.contract";
import { apiFetch } from "../api/api-fetch.ts";

// All the user's payees, loaded once and kept in sync through TanStack Query.
export const payees = collectionOptions("finance.payees", (client) =>
  queryCollectionOptions({
    queryKey: ["finance", "payees"],
    queryFn: ({ signal }) => apiFetch<Payee[]>("/finance/payees", { signal }),
    queryClient: client.requireDependency<QueryClient>("queryClient"),
    getKey: (payee) => payee.id,
  }),
);
