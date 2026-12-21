import { coalesce, eq, sum, useLiveQuery } from "@tanstack/react-db";
import { accounts } from "./accounts.collection.ts";
import { transactions } from "./transactions.collection.ts";

// Each account with its balance in cents: the sum of its transactions. A split's parts are nested
// in their transaction, so they aren't counted twice.
export function useAccountBalances() {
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
          type: account.type,
          onBudget: account.onBudget,
          closed: account.closed,
          balance: coalesce(total?.balance, 0),
        }));
    },
  });
}
