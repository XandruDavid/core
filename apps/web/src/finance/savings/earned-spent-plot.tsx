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

// Two bars per month, earned and spent, and what was saved, the difference, as a line. The top of
// the spent bar is only outlined for money that paid off debt or bought an asset.
export function EarnedSpentPlot({
  months,
}: {
  months: readonly SavingsMonth[];
}) {
  const definition = useMemo(() => {
    const bars = months.flatMap((month) => {
      const { earned, spent } = month;
      const gone = spent - Math.max(0, Math.min(month.kept, spent));
      return [
        { ...month, part: "in" as const, from: 0, to: earned },
        { ...month, part: "out" as const, from: 0, to: gone },
        ...(gone < spent
          ? [{ ...month, part: "kept" as const, from: gone, to: spent }]
          : []),
      ];
    });
    return defineChart({
      marks: [
        barY(bars, {
          id: "earned-spent",
          x: "month",
          y1: "from",
          y2: "to",
          // The two parts of what was spent share a bar.
          z: ({ part }) => (part === "in" ? "in" : "out"),
          key: ({ month, part }) => `${month}:${part}`,
          layout: group({ padding: 0.05 }),
          fill: ({ part, current }) => (current ? currentColors : colors)[part],
          stroke: ({ part, current }) =>
            (current ? currentColors : colors)[part === "in" ? "in" : "out"],
          maxThickness: 32,
        }),
        ruleY([0], { id: "zero", stroke: "var(--muted-foreground)" }),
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
