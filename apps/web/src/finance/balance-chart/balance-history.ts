import { useLiveQuery } from "@tanstack/react-db";
import type { Transaction } from "api/finance/transactions/transaction.contract";
import { useMemo } from "react";
import { accounts } from "../accounts/accounts.collection.ts";
import { transactions } from "../transactions/transactions.collection.ts";
import { day, parseDay, type TimeWindow } from "./time-window.ts";

export const netWorthId = "net-worth";

// One line of the chart.
export interface Series {
  id: string;
  name: string;
  color: string;
}

// A series' running balance: each of its transactions in date order, its day, and the balance in
// cents after it.
export interface Ledger {
  series: Series;
  transactions: Transaction[];
  times: number[];
  balances: number[];
}

// The net worth and each account's ledger, every day with a transaction, and the span from the
// first of those days to the end of today.
export interface BalanceHistory {
  ledgers: readonly Ledger[];
  days: readonly number[];
  extent: TimeWindow;
}

// The chart library's default palette.
const palette = [
  "#2563eb",
  "#f97316",
  "#10b981",
  "#8b5cf6",
  "#ec4899",
  "#06b6d4",
];

export function useBalanceHistory(): BalanceHistory {
  const { data: accountRows } = useLiveQuery((q) =>
    q.from({ account: accounts }).orderBy(({ account }) => account.name),
  );
  const { data: rows } = useLiveQuery((q) =>
    q
      .from({ transaction: transactions })
      .orderBy(({ transaction }) => transaction.date)
      .orderBy(({ transaction }) => transaction.id),
  );

  return useMemo(() => {
    const ledgers = [
      { id: netWorthId, name: "Net worth" },
      ...accountRows.map(({ name }) => ({ id: name, name })),
    ].map(({ id, name }, index): Ledger => ({
      series: {
        id,
        name,
        color: palette[index % palette.length] ?? "currentColor",
      },
      transactions: [],
      times: [],
      balances: [],
    }));
    const [total, ...accountLedgers] = ledgers;
    const byAccount = new Map(
      accountRows.map(({ id }, index) => [id, accountLedgers[index]]),
    );
    const add = (
      ledger: Ledger | undefined,
      transaction: Transaction,
      time: number,
    ) => {
      if (!ledger) return;
      ledger.transactions.push(transaction);
      ledger.times.push(time);
      ledger.balances.push((ledger.balances.at(-1) ?? 0) + transaction.amount);
    };
    const days: number[] = [];
    for (const transaction of rows) {
      const time = parseDay(transaction.date);
      if (days.at(-1) !== time) days.push(time);
      add(byAccount.get(transaction.accountId), transaction, time);
      add(total, transaction, time);
    }

    const now = new Date();
    const to =
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) + day;
    const extent = { from: days[0] ?? to - day, to };
    return { ledgers, days, extent };
  }, [accountRows, rows]);
}
