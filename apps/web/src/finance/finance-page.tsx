import { eq, useLiveQuery } from "@tanstack/react-db";
import { Link } from "@tanstack/react-router";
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
    <main>
      <h1>Finance</h1>
      <p>
        <Link to="/finance/transactions">All transactions</Link>
        {unreviewed.length > 0 && (
          <>
            {" · "}
            <Link to="/finance/transactions" search={{ reviewed: false }}>
              {unreviewed.length} to review
            </Link>
          </>
        )}
      </p>
      <h2>Balances over time</h2>
      <BalanceChart />
      <AccountBalances />
      <h2>Savings per month</h2>
      <SavingsChart />
      <h2>Import</h2>
      <ImportForm />
    </main>
  );
}
