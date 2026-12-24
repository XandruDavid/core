import { eq, useLiveQuery } from "@tanstack/react-db";
import { ButtonLink } from "@/components/button-link.tsx";
import { Page, PageSection } from "@/components/page.tsx";
import { AccountBalances } from "./accounts/account-balances.tsx";
import { BalanceChart } from "./balance-chart/balance-chart.tsx";
import { ImportForm } from "./imports/import-form.tsx";
import { SavingsChart } from "./savings-chart/savings-chart.tsx";
import { transactions } from "./transactions/transactions.collection.ts";

export function FinancePage() {
  const { data: unreviewed } = useLiveQuery((q) =>
    q
      .from({ transaction: transactions })
      .where(({ transaction }) => eq(transaction.reviewed, false)),
  );

  return (
    <Page
      title="Finance"
      actions={
        <>
          {unreviewed.length > 0 && (
            <ButtonLink
              variant="outline"
              to="/finance/transactions"
              search={{ reviewed: false }}
            >
              {unreviewed.length} to review
            </ButtonLink>
          )}
          <ButtonLink variant="outline" to="/finance/transactions">
            All transactions
          </ButtonLink>
        </>
      }
    >
      <PageSection title="Balances over time">
        <BalanceChart />
      </PageSection>
      <PageSection title="Accounts">
        <AccountBalances />
      </PageSection>
      <PageSection title="Savings per month">
        <SavingsChart />
      </PageSection>
      <PageSection title="Import">
        <ImportForm />
      </PageSection>
    </Page>
  );
}
