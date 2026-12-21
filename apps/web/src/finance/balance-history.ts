import { useLiveQuery } from "@tanstack/react-db";
import { useMemo } from "react";
import { accounts } from "./accounts.collection.ts";
import { transactions } from "./transactions.collection.ts";

export const netWorth = "Net worth";
export const day = 24 * 60 * 60 * 1000;

// A series' running balance: the balance in cents after each of its transactions, in date order.
export interface Ledger {
  series: string;
  ids: string[];
  times: number[];
  balances: number[];
}

// A span of time in UTC milliseconds; `to` is exclusive.
export interface TimeWindow {
  from: number;
  to: number;
}

const utcDay = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

// The net worth and each account's ledger, and the span from the first transaction's day to
// the end of today.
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
      ids: [],
      times: [],
      balances: [],
    });
    const total = empty(netWorth);
    const byAccount = new Map(
      accountRows.map((account) => [account.id, empty(account.name)]),
    );
    const add = (ledger: Ledger, id: string, time: number, amount: number) => {
      ledger.ids.push(id);
      ledger.times.push(time);
      ledger.balances.push((ledger.balances.at(-1) ?? 0) + amount);
    };
    for (const { id, accountId, date, amount, transferAccountId } of rows) {
      const time = utcDay(date);
      const ledger = byAccount.get(accountId);
      if (ledger) add(ledger, id, time, amount);
      // A transfer's two sides cancel out, so net worth skips them instead of spiking.
      if (!transferAccountId) add(total, id, time, amount);
    }

    const now = new Date();
    const to =
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) + day;
    const first = rows[0];
    const extent: TimeWindow = {
      from: first ? utcDay(first.date) : to - day,
      to,
    };
    return { ledgers: [total, ...byAccount.values()], extent };
  }, [accountRows, rows]);
}
