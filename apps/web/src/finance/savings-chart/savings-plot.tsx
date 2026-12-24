import { barY, defineChart, lineY, ruleY } from "@tanstack/charts";
import { decorative } from "@tanstack/charts/mark/decorative";
import { useMemo } from "react";
import {
  colors,
  currentColors,
  MonthChart,
  monthChartOptions,
} from "./month-chart.tsx";
import type { SavingsMonth } from "./monthly-savings.ts";

// A bar per month, up for saved and down for overspent, and the average of twelve as a line.
export function SavingsPlot({ months }: { months: readonly SavingsMonth[] }) {
  const definition = useMemo(
    () =>
      defineChart({
        marks: [
          barY(months, {
            id: "saved",
            x: "month",
            y: "saved",
            key: "month",
            fill: ({ saved, current }) =>
              (current ? currentColors : colors)[saved < 0 ? "out" : "in"],
            maxThickness: 48,
            radius: { end: 3 },
          }),
          ruleY([0], { id: "zero", stroke: "var(--muted-foreground)" }),
          decorative(
            lineY(months, {
              id: "average",
              x: "month",
              y: "average",
              stroke: colors.line,
              strokeWidth: 2,
            }),
          ),
        ],
        ...monthChartOptions(months),
      }),
    [months],
  );
  return (
    <MonthChart definition={definition} ariaLabel="Money saved each month" />
  );
}
