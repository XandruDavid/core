import type { ChartPoint } from "@tanstack/charts";
import { useLiveQuery } from "@tanstack/react-db";
import type { Transaction } from "api/finance/transactions/transaction.contract";
import { useLayoutEffect, useMemo, useRef } from "react";
import { accounts } from "./accounts.collection.ts";
import type { BalancePoint } from "./balance-detail.ts";
import { netWorth } from "./balance-history.ts";
import { categories } from "./categories.collection.ts";
import { payees } from "./payees.collection.ts";

const money = new Intl.NumberFormat(undefined, {
  style: "currency",
  currency: "EUR",
});
const signed = new Intl.NumberFormat(undefined, {
  style: "currency",
  currency: "EUR",
  signDisplay: "exceptZero",
});
const dayFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeZone: "UTC",
});
const monthFormat = new Intl.DateTimeFormat(undefined, {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

// What a point stands for, as the hovered date's label.
function periodLabel({ date, period }: BalancePoint) {
  if (period === "today") return "Today";
  if (period === "month") return monthFormat.format(date);
  if (period === "week") return `Week of ${dayFormat.format(date)}`;
  return dayFormat.format(date);
}
const shownTransactions = 4;
const gap = 4;
// The date label's height above the plot's top; the cards start below it.
const dateHeight = 22;

function useNames() {
  const { data: accountRows } = useLiveQuery((q) =>
    q.from({ account: accounts }),
  );
  const { data: payeeRows } = useLiveQuery((q) => q.from({ payee: payees }));
  const { data: categoryRows } = useLiveQuery((q) =>
    q.from({ category: categories }),
  );
  return useMemo(() => {
    const names = (rows: readonly { id: string; name: string }[]) =>
      new Map(rows.map((row) => [row.id, row.name]));
    return {
      accounts: names(accountRows),
      payees: names(payeeRows),
      categories: names(categoryRows),
    };
  }, [accountRows, payeeRows, categoryRows]);
}

// One card per focused line, beside its point: the line's balance and, at the transaction level,
// the day's change and the account's transactions. Cards that would overlap are pushed apart.
export function BalanceCards({
  points,
  plotWidth,
  plotHeight,
  colors,
}: {
  points: readonly ChartPoint<BalancePoint>[];
  plotWidth: number;
  plotHeight: number;
  colors: ReadonlyMap<string, string>;
}) {
  const names = useNames();
  const cards = useRef<(HTMLDivElement | null)[]>([]);
  const sorted = useMemo(() => [...points].sort((a, b) => a.y - b.y), [points]);

  // Lays the cards out before paint: centred on their points, then nudged down past the date
  // and the card above, and back up if the last one runs off the bottom.
  useLayoutEffect(() => {
    const elements = cards.current.slice(0, sorted.length);
    const heights = elements.map((element) => element?.offsetHeight ?? 0);
    const tops = sorted.map(
      (point, index) => point.y - (heights[index] ?? 0) / 2,
    );
    for (let index = 0; index < tops.length; index++) {
      const minimum =
        index === 0
          ? dateHeight + gap
          : (tops[index - 1] ?? 0) + (heights[index - 1] ?? 0) + gap;
      tops[index] = Math.max(tops[index] ?? 0, minimum);
    }
    let bottom = plotHeight;
    for (let index = tops.length - 1; index >= 0; index--) {
      const top = Math.min(tops[index] ?? 0, bottom - (heights[index] ?? 0));
      tops[index] = top;
      bottom = top - gap;
    }
    elements.forEach((element, index) => {
      if (element)
        element.style.top = `${Math.max(dateHeight + gap, tops[index] ?? 0)}px`;
    });
  }, [sorted, plotHeight]);

  const describe = (transaction: Transaction) => {
    if (transaction.transferAccountId) {
      const other =
        names.accounts.get(transaction.transferAccountId) ?? "another account";
      return transaction.amount < 0
        ? `Transfer to ${other}`
        : `Transfer from ${other}`;
    }
    const payee = transaction.payeeId
      ? names.payees.get(transaction.payeeId)
      : null;
    const category = transaction.categoryId
      ? names.categories.get(transaction.categoryId)
      : transaction.splits.length > 0
        ? "Split"
        : null;
    return [payee, category].filter(Boolean).join(" · ") || "Transaction";
  };

  const first = sorted[0];
  if (!first) return null;
  const date = (
    <div
      style={{
        position: "absolute",
        top: 0,
        left: first.x,
        transform: "translateX(-50%)",
        transition: "left 120ms ease-out",
        pointerEvents: "none",
        background: "#111827",
        color: "white",
        borderRadius: 4,
        padding: "2px 6px",
        font: "12px system-ui, sans-serif",
        whiteSpace: "nowrap",
      }}
    >
      {periodLabel(first.datum)}
    </div>
  );

  const cardsElements = sorted.map((point, index) => {
    const { series, balance, period, transactions } = point.datum;
    const leftSide = point.x > plotWidth / 2;
    const change = transactions.reduce((sum, { amount }) => sum + amount, 0);
    const listed = series === netWorth ? [] : transactions;
    return (
      <div
        key={series}
        ref={(element) => {
          cards.current[index] = element;
        }}
        style={{
          position: "absolute",
          left: point.x + (leftSide ? -12 : 12),
          transform: leftSide ? "translateX(-100%)" : undefined,
          transition: "top 120ms ease-out, left 120ms ease-out",
          pointerEvents: "none",
          background: "white",
          border: "1px solid #e5e7eb",
          [leftSide ? "borderRight" : "borderLeft"]:
            `3px solid ${colors.get(series) ?? "currentColor"}`,
          borderRadius: 6,
          boxShadow: "0 2px 8px rgb(0 0 0 / 0.08)",
          padding: "4px 8px",
          font: "12px system-ui, sans-serif",
          whiteSpace: "nowrap",
        }}
      >
        <div>
          {series}: <strong>{money.format(balance / 100)}</strong>
          {period === "transaction" && change !== 0 && (
            <span style={{ color: "#6b7280" }}>
              {" "}
              ({signed.format(change / 100)})
            </span>
          )}
        </div>
        {listed.slice(0, shownTransactions).map((transaction) => (
          <div
            key={transaction.id}
            style={{
              display: "flex",
              gap: 12,
              justifyContent: "space-between",
            }}
          >
            <span style={{ color: "#4b5563" }}>{describe(transaction)}</span>
            <span>{signed.format(transaction.amount / 100)}</span>
          </div>
        ))}
        {listed.length > shownTransactions && (
          <div style={{ color: "#6b7280" }}>
            and {listed.length - shownTransactions} more
          </div>
        )}
      </div>
    );
  });
  return (
    <>
      {date}
      {cardsElements}
    </>
  );
}
