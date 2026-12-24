import type { Account } from "api/finance/accounts/account.contract";
import { useMemo } from "react";
import {
  type AccountHistory,
  useAccountHistories,
} from "../accounts/account-histories.ts";
import { day, parseDay, type TimeWindow } from "./time-window.ts";

export const netWorthId = "net-worth";

// One line of the chart. Its id is the account's, since two accounts can share a name.
export interface Series {
  id: string;
  name: string;
  // Null for the net worth.
  type: Account["type"] | null;
  color: string;
}

// A series' running balance: each step of it in date order, its day, and the balance in
// cents after it.
export interface Ledger {
  series: Series;
  changes: AccountHistory["changes"];
  times: number[];
  balances: number[];
}

// The net worth and each account's ledger, every day one changes, and the span from the
// first of those days to the end of today.
export interface BalanceHistory {
  ledgers: readonly Ledger[];
  days: readonly number[];
  extent: TimeWindow;
}

// The net worth's colour is its own; the accounts share the chart library's default palette and four
// more.
const netWorthColor = "#111827";
const palette = [
  "#2563eb",
  "#f97316",
  "#10b981",
  "#8b5cf6",
  "#ec4899",
  "#06b6d4",
  "#854d0e",
  "#64748b",
  "#84cc16",
  "#be123c",
];

export function useBalanceHistory(): BalanceHistory {
  const histories = useAccountHistories();

  return useMemo(() => {
    const lines = [
      {
        id: netWorthId,
        name: "Net worth",
        type: null,
        color: netWorthColor,
        changes: histories
          .flatMap(({ changes }) => changes)
          .sort((a, b) => a.date.localeCompare(b.date)),
      },
      ...histories.map(({ account: { id, name, type }, changes }, index) => ({
        id,
        name,
        type,
        color: palette[index % palette.length] ?? "currentColor",
        changes,
      })),
    ];
    const ledgers = lines.map(({ id, name, type, color, changes }): Ledger => {
      let balance = 0;
      return {
        series: { id, name, type, color },
        changes,
        times: changes.map(({ date }) => parseDay(date)),
        balances: changes.map(({ amount }) => (balance += amount)),
      };
    });
    // The net worth has every account's changes.
    const days = [...new Set(ledgers[0]?.times)];

    const now = new Date();
    const to =
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) + day;
    const extent = { from: days[0] ?? to - day, to };
    return { ledgers, days, extent };
  }, [histories]);
}
