import type { QueryClient } from "@tanstack/react-query";
import { collectionOptions } from "@tanstack/react-db";
import { queryCollectionOptions } from "@tanstack/query-db-collection";
import type { Category } from "api/finance/categories/category.contract";
import { apiFetch } from "../../api/api-fetch.ts";

// All the user's categories, loaded once and kept in sync through TanStack Query.
export const categories = collectionOptions("finance.categories", (client) =>
  queryCollectionOptions({
    queryKey: ["finance", "categories"],
    queryFn: ({ signal }) =>
      apiFetch<Category[]>("/finance/categories", { signal }),
    queryClient: client.requireDependency<QueryClient>("queryClient"),
    getKey: (category) => category.id,
  }),
);
