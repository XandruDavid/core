import { sum, useLiveQuery } from "@tanstack/react-db";
import { useMemo } from "react";
import { accounts } from "./accounts.collection.ts";
import { transactions } from "./transactions.collection.ts";

export const netWorth = "Net worth";

// One series' balance in cents at the end of a day.
export interface BalancePoint {
  key: string;
  series: string;
  date: Date;
  balance: number;
}

const day = 24 * 60 * 60 * 1000;
const utcDay = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

// Every account's balance, plus net worth, at the end of each week (Sunday, UTC) from the first
// transaction to today, and today itself. Weekly rather than daily: daily points (~1,800 per line
// over five years) took the chart about 1.5s to update and lost the morph between ranges.
export function useBalanceHistory() {
  const { data: accountRows } = useLiveQuery((q) =>
    q.from({ account: accounts }).orderBy(({ account }) => account.name),
  );
  // Each account's net change per day, computed incrementally by the live query.
  const { data: changes } = useLiveQuery((q) =>
    q
      .from({ transaction: transactions })
      .groupBy(({ transaction }) => [transaction.accountId, transaction.date])
      .select(({ transaction }) => ({
        accountId: transaction.accountId,
        date: transaction.date,
        amount: sum(transaction.amount),
      })),
  );

  return useMemo(() => {
    const series = [netWorth, ...accountRows.map((account) => account.name)];
    if (changes.length === 0) return { series, points: [] };

    const changesByDay = new Map<number, Map<string, number>>();
    let first = Number.POSITIVE_INFINITY;
    for (const { accountId, date, amount } of changes) {
      const time = utcDay(date);
      first = Math.min(first, time);
      const dayChanges = changesByDay.get(time) ?? new Map<string, number>();
      dayChanges.set(accountId, amount);
      changesByDay.set(time, dayChanges);
    }

    const now = new Date();
    const today = Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate(),
    );
    const balances = new Map(accountRows.map((account) => [account.id, 0]));
    const points: BalancePoint[] = [];
    for (let time = first; time <= today; time += day) {
      for (const [accountId, amount] of changesByDay.get(time) ?? []) {
        balances.set(accountId, (balances.get(accountId) ?? 0) + amount);
      }
      const date = new Date(time);
      if (date.getUTCDay() !== 0 && time !== today) continue;
      let total = 0;
      for (const account of accountRows) {
        const balance = balances.get(account.id) ?? 0;
        total += balance;
        points.push({
          key: `${account.id}:${time}`,
          series: account.name,
          date,
          balance,
        });
      }
      points.push({
        key: `${netWorth}:${time}`,
        series: netWorth,
        date,
        balance: total,
      });
    }
    return { series, points };
  }, [accountRows, changes]);
}
