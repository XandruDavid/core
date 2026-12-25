import { createFileRoute } from "@tanstack/react-router";
import { NetWorthPage } from "../../../../finance/net-worth/net-worth-page.tsx";

export const Route = createFileRoute("/_authenticated/_app/finance/net-worth")({
  component: NetWorthPage,
});
