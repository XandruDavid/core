import type { QueryClient } from "@tanstack/react-query";
import { collectionOptions } from "@tanstack/react-db";
import { queryCollectionOptions } from "@tanstack/query-db-collection";
import type { CategoryGroup } from "api/finance/categories/category-group.contract";
import { apiFetch } from "../../api/api-fetch.ts";

// All the user's category groups, loaded once and kept in sync through TanStack Query.
export const categoryGroups = collectionOptions(
  "finance.categoryGroups",
  (client) =>
    queryCollectionOptions({
      queryKey: ["finance", "categoryGroups"],
      queryFn: ({ signal }) =>
        apiFetch<CategoryGroup[]>("/finance/category-groups", { signal }),
      queryClient: client.requireDependency<QueryClient>("queryClient"),
      getKey: (group) => group.id,
    }),
);
