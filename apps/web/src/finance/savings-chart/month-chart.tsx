import type { ChartPoint, DomChartDefinition } from "@tanstack/charts";
import { Chart } from "@tanstack/charts/react";
import { scaleBand } from "@tanstack/charts/scales/band";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import {
  ChartCard,
  ChartCardRow,
  ChartCardTitle,
} from "@/components/chart-overlay.tsx";
import { formatChange, formatMonth, formatWholeEuros } from "../format.ts";
import type { SavingsMonth } from "./monthly-savings.ts";

const height = 300;

// Blue for money in and saved, red for money out and overspent; faded for the current month. Money
// out that's kept, as less debt or an asset, only has a red outline.
export const colors = {
  in: "var(--money-in)",
  out: "var(--money-out)",
  kept: "var(--card)",
  line: "var(--foreground)",
};
export const currentColors = {
  in: "var(--money-in-faded)",
  out: "var(--money-out-faded)",
  kept: "var(--card)",
};

const shortMonth = new Intl.DateTimeFormat(undefined, {
  month: "short",
  timeZone: "UTC",
});
const firstDay = (month: string) => new Date(`${month}-01T00:00:00Z`);

// January as its year, the other months by name.
const tickLabel = (month: string) =>
  month.endsWith("-01")
    ? month.slice(0, 4)
    : shortMonth.format(firstDay(month));

// What the charts of these months have in common: a band per month, euros, and hovering anywhere
// in a month's column, however short its bars are.
export const monthChartOptions = (months: readonly SavingsMonth[]) => ({
  scales: {
    x: {
      scale: scaleBand<string>()
        .domain(months.map(({ month }) => month))
        .padding(0.2),
      axis: {
        ticks: {
          // Beyond two years only the Januaries are labelled.
          values: months
            .map(({ month }) => month)
            .filter((month) => months.length <= 25 || month.endsWith("-01")),
          format: tickLabel,
        },
      },
    },
    y: {
      scale: scaleLinear,
      nice: true,
      grid: true,
      axis: { ticks: { format: formatWholeEuros } },
    },
  },
  focus: "nearest-x" as const,
  focusRing: false as const,
  maxFocusDistance: Number.POSITIVE_INFINITY,
});

// A chart with a card for the hovered month. Clicking a month opens its transactions.
export function MonthChart<T extends SavingsMonth>({
  definition,
  ariaLabel,
}: {
  definition: DomChartDefinition<T, string, number>;
  ariaLabel: string;
}) {
  const navigate = useNavigate();
  const wrapper = useRef<HTMLDivElement>(null);
  const [focus, setFocus] = useState<{
    point: ChartPoint<SavingsMonth>;
    width: number;
  } | null>(null);

  return (
    <div ref={wrapper} className="relative cursor-pointer">
      <Chart
        definition={definition}
        height={height}
        ariaLabel={ariaLabel}
        onFocusChange={(point) =>
          setFocus(point && { point, width: wrapper.current?.clientWidth ?? 0 })
        }
        onSelect={(point) => {
          if (!point) return;
          const { month } = point.datum;
          const start = firstDay(month);
          const end = new Date(
            Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0),
          );
          void navigate({
            to: "/finance/transactions",
            search: { from: `${month}-01`, to: end.toISOString().slice(0, 10) },
          });
        }}
      />
      {focus && <MonthCard {...focus} />}
    </div>
  );
}

function MonthCard({
  point: { x, datum },
  width,
}: {
  point: ChartPoint<SavingsMonth>;
  width: number;
}) {
  const leftSide = x > width / 2;
  const rows: [string, number][] = [
    ["Income", datum.income],
    ["Spending", datum.spending],
  ];
  if (datum.kept !== 0) {
    rows.push(["of it for debt or assets", -datum.kept]);
  }
  if (datum.uncategorised !== 0) {
    rows.push(["Uncategorised", datum.uncategorised]);
  }
  return (
    <ChartCard x={x} top={8} offset={30} flip={leftSide}>
      <ChartCardTitle note={datum.current ? "so far" : undefined}>
        {formatMonth(firstDay(datum.month))}
      </ChartCardTitle>
      {rows.map(([label, amount]) => (
        <ChartCardRow key={label} label={label} value={formatChange(amount)} />
      ))}
      <ChartCardRow
        label={datum.saved < 0 ? "Overspent" : "Saved"}
        value={formatChange(datum.saved)}
        strong
      />
      {datum.average !== null && (
        <ChartCardRow
          label="Average of 12 months"
          value={formatChange(datum.average)}
        />
      )}
    </ChartCard>
  );
}
