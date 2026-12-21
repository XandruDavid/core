import { QueryClient } from "@tanstack/react-query";
import { DbClient } from "@tanstack/react-db";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen.ts";

export const queryClient = new QueryClient();

// Holds the TanStack DB collections, which fetch through queryClient. Signing out cleans it up.
export const dbClient = new DbClient({ queryClient });

export const router = createRouter({
  routeTree,
  context: { queryClient, dbClient },
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
