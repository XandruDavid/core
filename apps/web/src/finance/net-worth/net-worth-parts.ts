import type { Account } from "api/finance/accounts/account.contract";
import { addMonths } from "api/finance/accounts/account-changes.shared";
import { useMemo } from "react";
import {
  type AccountHistory,
  useAccountHistories,
} from "../accounts/account-histories.ts";
import { day, isoDay, parseDay, today } from "../dates.ts";

// What the net worth is made of, by the type of account.
export type Part = "cash" | "assets" | "debt";

const partOf: Record<Account["type"], Part> = {
  checking: "cash",
  savings: "cash",
  cash: "cash",
  credit_card: "debt",
  loan: "debt",
  investment: "assets",
  asset: "assets",
};

// The parts at the end of a day, in cents. Debt is negative, so they add up to the net worth.
export type NetWorth = Record<Part, number> & { date: Date; total: number };

// The net worth at the end of each of the days, which are in order.
function netWorthOn(
  histories: readonly AccountHistory[],
  days: readonly string[],
): NetWorth[] {
  const changes = histories
    .flatMap(({ account: { type }, changes }) =>
      changes.map(({ date, amount }) => ({ date, amount, part: partOf[type] })),
    )
    .sort((a, b) => a.date.localeCompare(b.date));
  const parts: Record<Part, number> = { cash: 0, assets: 0, debt: 0 };
  let next = 0;
  return days.map((date) => {
    for (; next < changes.length; next++) {
      const change = changes[next];
      if (!change || change.date > date) break;
      parts[change.part] += change.amount;
    }
    return {
      ...parts,
      date: new Date(parseDay(date)),
      total: parts.cash + parts.assets + parts.debt,
    };
  });
}

// The net worth today and at the end of every third month before, back to before the first
// account's start: enough for its trend, without each month's ups and downs. And what it gained
// this year.
export function useNetWorth(): { points: NetWorth[]; gained: number } {
  const histories = useAccountHistories();

  return useMemo(() => {
    const now = today();
    const start = histories.reduce(
      (first, { changes: [change] }) =>
        change && change.date < first ? change.date : first,
      now,
    );
    const thisMonth = `${now.slice(0, 7)}-01`;
    const days = [now];
    for (let months = -2; (days[0] ?? start) >= start; months -= 3) {
      days.unshift(isoDay(parseDay(addMonths(thisMonth, months)) - day));
    }

    const points = netWorthOn(histories, days);
    const [yearStart] = netWorthOn(histories, [
      `${Number(now.slice(0, 4)) - 1}-12-31`,
    ]);
    const gained = (points.at(-1)?.total ?? 0) - (yearStart?.total ?? 0);
    return { points, gained };
  }, [histories]);
}
