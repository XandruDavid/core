import { createFileRoute } from "@tanstack/react-router";
import { loadFinance } from "../../finance/finance-loader.ts";
import { AppShell } from "../../shell/app-shell.tsx";

// The pages with the sidebar. It and all of them show finance data, so that's loaded here.
export const Route = createFileRoute("/_authenticated/_app")({
  loader: ({ context: { dbClient } }) => loadFinance(dbClient),
  component: AppShell,
});
