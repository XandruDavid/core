import { coalesce, eq, sum, useLiveQuery } from "@tanstack/react-db";
import { formatMoney } from "../format.ts";
import { transactions } from "../transactions/transactions.collection.ts";
import { accounts } from "./accounts.collection.ts";

// Each account with its balance in cents: the sum of its transactions. A split's parts are nested
// in their transaction, so they aren't counted twice.
function useAccountBalances() {
  return useLiveQuery({
    query: (q) => {
      const balances = q
        .from({ transaction: transactions })
        .groupBy(({ transaction }) => transaction.accountId)
        .select(({ transaction }) => ({
          accountId: transaction.accountId,
          balance: sum(transaction.amount),
        }));
      return q
        .from({ account: accounts })
        .leftJoin({ total: balances }, ({ account, total }) =>
          eq(account.id, total.accountId),
        )
        .orderBy(({ account }) => account.name)
        .select(({ account, total }) => ({
          id: account.id,
          name: account.name,
          onBudget: account.onBudget,
          closed: account.closed,
          balance: coalesce(total?.balance, 0),
        }));
    },
  });
}

// The accounts with their balances today, and the totals over them.
export function AccountBalances() {
  const { data: rows } = useAccountBalances();
  // A handful of accounts: plain sums over the live query's rows.
  const total = (of: typeof rows) =>
    formatMoney(of.reduce((sum, { balance }) => sum + balance, 0));

  return (
    <section>
      <h2>Accounts</h2>
      <ul>
        {rows.map((account) => (
          <li key={account.id}>
            {account.name}: {formatMoney(account.balance)}
            {account.onBudget ? "" : " (off budget)"}
            {account.closed ? " (closed)" : ""}
          </li>
        ))}
      </ul>
      <h2>Totals</h2>
      <p>On budget: {total(rows.filter(({ onBudget }) => onBudget))}</p>
      <p>Net worth: {total(rows)}</p>
    </section>
  );
}
