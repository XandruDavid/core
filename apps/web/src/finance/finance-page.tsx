import { eq, useLiveQuery } from "@tanstack/react-db";
import { Link } from "@tanstack/react-router";
import { BalanceChart } from "./balance-chart.tsx";
import { useAccountBalances } from "./balances.ts";
import { ImportForm } from "./import-form.tsx";
import { transactions } from "./transactions.collection.ts";

const money = new Intl.NumberFormat(undefined, {
  style: "currency",
  currency: "EUR",
});
const format = (cents: number) => money.format(cents / 100);

export function FinancePage() {
  const { data: accounts } = useAccountBalances();
  const { data: unreviewed } = useLiveQuery((q) =>
    q
      .from({ transaction: transactions })
      .where(({ transaction }) => eq(transaction.reviewed, false)),
  );

  // Totals over a handful of accounts: plain sums over the live query's rows.
  const total = (rows: typeof accounts) =>
    rows.reduce((sum, { balance }) => sum + balance, 0);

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
      <h2>Accounts</h2>
      <ul>
        {accounts.map((account) => (
          <li key={account.id}>
            {account.name}: {format(account.balance)}
            {account.onBudget ? "" : " (off budget)"}
            {account.closed ? " (closed)" : ""}
          </li>
        ))}
      </ul>
      <h2>Totals</h2>
      <p>On budget: {format(total(accounts.filter((a) => a.onBudget)))}</p>
      <p>Net worth: {format(total(accounts))}</p>
      <h2>Import</h2>
      <ImportForm />
    </main>
  );
}
