import { Page, PageSection } from "@/components/page.tsx";
import { AccountBalances } from "../accounts/account-balances.tsx";
import { BalanceChart } from "./balance-chart.tsx";

export function NetWorthPage() {
  return (
    <Page title="Net worth">
      <PageSection title="Balances over time">
        <BalanceChart />
      </PageSection>
      <PageSection title="Accounts">
        <AccountBalances />
      </PageSection>
    </Page>
  );
}
