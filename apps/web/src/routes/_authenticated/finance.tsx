import { createFileRoute, Outlet } from "@tanstack/react-router";
import { loadFinance } from "../../finance/finance-loader.ts";

export const Route = createFileRoute("/_authenticated/finance")({
  loader: ({ context: { dbClient } }) => loadFinance(dbClient),
  component: Outlet,
});
