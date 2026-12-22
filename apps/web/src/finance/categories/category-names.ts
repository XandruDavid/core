import { useLiveQuery } from "@tanstack/react-db";
import { useMemo } from "react";
import { categories } from "./categories.collection.ts";

// Every category's name by its id.
export function useCategoryNames(): ReadonlyMap<string, string> {
  const { data } = useLiveQuery((q) => q.from({ category: categories }));
  return useMemo(() => new Map(data.map(({ id, name }) => [id, name])), [data]);
}
