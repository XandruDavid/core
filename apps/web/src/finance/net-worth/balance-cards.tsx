import type { ChartPoint } from "@tanstack/charts";
import { useLayoutEffect, useMemo, useRef } from "react";
import {
  ChartCard,
  ChartCardRow,
  ChartCardTitle,
  ChartDot,
  ChartLabel,
  ChartRule,
} from "@/components/chart-overlay.tsx";
import type { BalancePoint } from "./balance-points.ts";
import { type Ledger, netWorthId } from "./balance-history.ts";
import { useCategoryNames } from "../categories/category-names.ts";
import {
  formatChange,
  formatDay,
  formatMoney,
  formatMonth,
} from "../format.ts";

// What a point stands for, as the hovered date's label.
function periodLabel({ date, period }: BalancePoint) {
  if (period === "today") return "Today";
  if (period === "month") return formatMonth(date);
  if (period === "week") return `Week of ${formatDay(date)}`;
  return formatDay(date);
}

const causes = {
  loan: "Loan",
  interest: "Interest and fees",
  value: "Change in value",
  noted: "Adjusted to noted balance",
};
const shownChanges = 4;
const gap = 4;
// The date label's height above the plot's top; the cards start below it.
const dateHeight = 22;

// A rule at the hovered date, a dot on every line there, and one card per line, beside its point:
// the line's balance and, at the transaction level, the day's change and what made it up. Cards
// that would overlap are pushed apart.
export function BalanceCards({
  points,
  plotWidth,
  plotHeight,
  axisY,
}: {
  points: readonly ChartPoint<BalancePoint>[];
  plotWidth: number;
  plotHeight: number;
  // Where the plot meets the date axis.
  axisY: number;
}) {
  const categoryNames = useCategoryNames();
  const cards = useRef<(HTMLDivElement | null)[]>([]);
  const sorted = useMemo(() => [...points].sort((a, b) => a.y - b.y), [points]);

  // Lays the cards out before paint: centred on their points, then nudged down past the date
  // and the card above, and back up if the last one runs off the bottom. Cards that don't fit the
  // plot's height together do run past it, rather than overlap.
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
    const stacked = heights.reduce((sum, each) => sum + each + gap, dateHeight);
    let bottom = Math.max(plotHeight, stacked);
    for (let index = tops.length - 1; index >= 0; index--) {
      const top = Math.min(tops[index] ?? 0, bottom - (heights[index] ?? 0));
      tops[index] = top;
      bottom = top - gap;
    }
    elements.forEach((element, index) => {
      if (element) element.style.top = `${tops[index] ?? 0}px`;
    });
  }, [sorted, plotHeight]);

  const describe = (step: Ledger["changes"][number]) => {
    if (!("transaction" in step)) return causes[step.cause];
    const { payee, categoryId, splits } = step.transaction;
    const category =
      splits.length > 0 ? "Split" : categoryNames.get(categoryId ?? "");
    return [payee, category].filter(Boolean).join(" · ") || "Transaction";
  };

  const first = sorted[0];
  if (!first) return null;
  return (
    <>
      <ChartRule x={first.x} height={axisY} />
      {sorted.map(({ x, y, datum: { series } }) => (
        <ChartDot key={series.id} x={x} y={y} color={series.color} />
      ))}
      <ChartLabel x={first.x}>{periodLabel(first.datum)}</ChartLabel>
      {sorted.map((point, index) => {
        const { series, balance, period, changes } = point.datum;
        const change = changes.reduce((sum, { amount }) => sum + amount, 0);
        const listed =
          // A change in value alone is already beside the balance.
          series.id === netWorthId ||
          changes.every(({ cause }) => cause === "value")
            ? []
            : changes;
        return (
          <ChartCard
            key={series.id}
            ref={(element) => {
              cards.current[index] = element;
            }}
            x={point.x}
            flip={point.x > plotWidth / 2}
            color={series.color}
          >
            <ChartCardTitle
              value={formatMoney(balance)}
              note={
                period === "transaction" && change !== 0
                  ? `(${formatChange(change)})`
                  : undefined
              }
            >
              {series.name}
            </ChartCardTitle>
            {listed.slice(0, shownChanges).map((step) => (
              <ChartCardRow
                key={"transaction" in step ? step.transaction.id : step.cause}
                label={describe(step)}
                value={formatChange(step.amount)}
              />
            ))}
            {listed.length > shownChanges && (
              <ChartCardRow
                label={`and ${listed.length - shownChanges} more`}
              />
            )}
          </ChartCard>
        );
      })}
    </>
  );
}
