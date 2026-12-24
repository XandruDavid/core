import { barY, defineChart, group, lineY, ruleY } from "@tanstack/charts";
import { decorative } from "@tanstack/charts/mark/decorative";
import { useMemo } from "react";
import {
  colors,
  currentColors,
  MonthChart,
  monthChartOptions,
} from "./month-chart.tsx";
import type { SavingsMonth } from "./monthly-savings.ts";

// Two bars per month, earned and spent, and what was saved, the difference, as a line.
export function EarnedSpentPlot({
  months,
}: {
  months: readonly SavingsMonth[];
}) {
  const definition = useMemo(() => {
    const bars = months.flatMap((month) => [
      { ...month, side: "in" as const, amount: month.earned },
      { ...month, side: "out" as const, amount: month.spent },
    ]);
    return defineChart({
      marks: [
        barY(bars, {
          id: "earned-spent",
          x: "month",
          y: "amount",
          z: "side",
          key: ({ month, side }) => `${month}:${side}`,
          layout: group({ padding: 0.05 }),
          fill: ({ side, current }) => (current ? currentColors : colors)[side],
          maxThickness: 32,
          radius: { end: 3 },
        }),
        ruleY([0], { id: "zero", stroke: "#6b7280" }),
        decorative(
          lineY(months, {
            id: "saved",
            x: "month",
            // Like the average, it ends with the last full month.
            y: ({ saved, current }) => (current ? null : saved),
            stroke: colors.line,
            strokeWidth: 2,
          }),
        ),
      ],
      ...monthChartOptions(months),
    });
  }, [months]);
  return (
    <MonthChart
      definition={definition}
      ariaLabel="Money earned, spent and saved each month"
    />
  );
}
