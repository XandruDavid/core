import { useLiveQuery } from "@tanstack/react-db";
import type { Transaction } from "api/finance/transactions/transaction.contract";
import { useMemo } from "react";
import { accounts } from "./accounts.collection.ts";
import { transactions } from "./transactions.collection.ts";

export const netWorth = "Net worth";
export const day = 24 * 60 * 60 * 1000;

// A series' running balance: each of its transactions in date order, its day, and the balance in
// cents after it.
export interface Ledger {
  series: string;
  transactions: Transaction[];
  times: number[];
  balances: number[];
}

// A span of time in UTC milliseconds; `to` is exclusive.
export interface TimeWindow {
  from: number;
  to: number;
}

const utcDay = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

// The net worth and each account's ledger, every day with a transaction, and the span from the
// first of those days to the end of today.
export function useBalanceLedgers() {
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
    const empty = (series: string): Ledger => ({
      series,
      transactions: [],
      times: [],
      balances: [],
    });
    const total = empty(netWorth);
    const byAccount = new Map(
      accountRows.map((account) => [account.id, empty(account.name)]),
    );
    const add = (ledger: Ledger, transaction: Transaction, time: number) => {
      ledger.transactions.push(transaction);
      ledger.times.push(time);
      ledger.balances.push((ledger.balances.at(-1) ?? 0) + transaction.amount);
    };
    const days: number[] = [];
    for (const transaction of rows) {
      const time = utcDay(transaction.date);
      if (days.at(-1) !== time) days.push(time);
      const ledger = byAccount.get(transaction.accountId);
      if (ledger) add(ledger, transaction, time);
      // A transfer's two sides cancel out, so net worth leaves them out.
      if (!transaction.transferAccountId) add(total, transaction, time);
    }

    const now = new Date();
    const to =
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) + day;
    const extent: TimeWindow = { from: days[0] ?? to - day, to };
    return { ledgers: [total, ...byAccount.values()], days, extent };
  }, [accountRows, rows]);
}
