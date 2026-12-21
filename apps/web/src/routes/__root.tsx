import type { QueryClient } from "@tanstack/react-query";
import type { DbClient } from "@tanstack/react-db";
import { createRootRouteWithContext, Outlet } from "@tanstack/react-router";

export interface RouterContext {
  queryClient: QueryClient;
  dbClient: DbClient;
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: Outlet,
});
