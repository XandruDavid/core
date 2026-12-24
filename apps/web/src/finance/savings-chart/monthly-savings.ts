import { useLiveQuery } from "@tanstack/react-db";
import { useMemo } from "react";
import { categories } from "../categories/categories.collection.ts";
import { categoryGroups } from "../categories/category-groups.collection.ts";
import { useAccountHistories } from "../accounts/account-histories.ts";
import { transactions } from "../transactions/transactions.collection.ts";
import { keptPayments } from "./kept-payments.ts";

// What a month's transactions add up to, in cents. Transfers between the user's own accounts are
// left out, so money moved into an investment account still counts as saved.
export interface SavingsMonth {
  // Such as "2026-12".
  month: string;
  income: number;
  // Negative, refunds included.
  spending: number;
  // Without a category it's either of the two, or both. It's real money, so it counts.
  uncategorised: number;
  // The same money by direction: what came in and what went out, both positive. An uncategorised
  // transaction goes by its sign.
  earned: number;
  spent: number;
  // The part of what was spent that paid off debt or bought an asset, positive.
  kept: number;
  // Earned minus spent.
  saved: number;
  // The mean saved over the twelve months ending with this one; null for the first eleven, and
  // for the current month, which isn't over.
  average: number | null;
  current: boolean;
}

const noTotals = () => ({
  income: 0,
  spending: 0,
  uncategorised: 0,
  earned: 0,
  spent: 0,
  kept: 0,
});

function monthAfter(month: string) {
  const [year = 0, number = 0] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number, 1)).toISOString().slice(0, 7);
}

// Every month from the first transaction's to the current one, oldest first.
export function useMonthlySavings(): SavingsMonth[] {
  const { data: rows } = useLiveQuery((q) =>
    q.from({ transaction: transactions }),
  );
  const { data: categoryRows } = useLiveQuery((q) =>
    q.from({ category: categories }),
  );
  const { data: groupRows } = useLiveQuery((q) =>
    q.from({ group: categoryGroups }),
  );

  const histories = useAccountHistories();

  return useMemo(() => {
    const kept = keptPayments(histories);
    const groupKinds = new Map(groupRows.map(({ id, kind }) => [id, kind]));
    const kinds = new Map(
      categoryRows.map(({ id, groupId }) => [id, groupKinds.get(groupId)]),
    );

    const totals = new Map<string, ReturnType<typeof noTotals>>();
    for (const transaction of rows) {
      const month = transaction.date.slice(0, 7);
      const total = totals.get(month) ?? noTotals();
      totals.set(month, total);
      const { splits } = transaction;
      // A split's parts carry its categories.
      for (const { id, categoryId, amount } of splits.length > 0
        ? splits
        : [transaction]) {
        const kind = kinds.get(categoryId ?? "") ?? "uncategorised";
        if (kind === "transfer") continue;
        total[kind] += amount;
        if (kind === "income" || (kind === "uncategorised" && amount > 0)) {
          total.earned += amount;
        } else {
          total.spent -= amount;
          total.kept += kept.get(id) ?? 0;
        }
      }
    }

    const currentMonth = new Date().toISOString().slice(0, 7);
    const first = [...totals.keys()].reduce(
      (earliest, month) => (month < earliest ? month : earliest),
      currentMonth,
    );
    const months: SavingsMonth[] = [];
    for (let month = first; month <= currentMonth; month = monthAfter(month)) {
      const total = totals.get(month) ?? noTotals();
      const saved = total.earned - total.spent;
      const current = month === currentMonth;
      const year = [...months.slice(-11).map((m) => m.saved), saved];
      months.push({
        month,
        ...total,
        saved,
        average: current || year.length < 12 ? null : mean(year),
        current,
      });
    }
    return months;
  }, [rows, categoryRows, groupRows, histories]);
}

export const mean = (values: readonly number[]) =>
  values.reduce((sum, value) => sum + value, 0) / values.length;
