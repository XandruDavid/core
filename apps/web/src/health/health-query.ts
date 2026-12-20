import { queryOptions } from "@tanstack/react-query";
import { fetchHealth } from "./health.ts";

export const healthQuery = queryOptions({
  queryKey: ["health"],
  queryFn: ({ signal }) => fetchHealth(signal),
});
