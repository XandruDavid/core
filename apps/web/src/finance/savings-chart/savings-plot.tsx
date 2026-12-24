import {
  barY,
  type ChartPoint,
  defineChart,
  lineY,
  ruleY,
} from "@tanstack/charts";
import { decorative } from "@tanstack/charts/mark/decorative";
import { Chart } from "@tanstack/charts/react";
import { scaleBand } from "@tanstack/charts/scales/band";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { useNavigate } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { formatChange, formatWholeEuros } from "../format.ts";
import type { SavingsMonth } from "./monthly-savings.ts";

const height = 300;

export const colors = {
  saved: "#2563eb",
  overspent: "#dc2626",
  average: "#111827",
};
const currentColors = { saved: "#93c5fd", overspent: "#fca5a5" };

const longMonth = new Intl.DateTimeFormat(undefined, {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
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

// The bars, with a card for the hovered month. Clicking one opens its transactions.
export function SavingsPlot({ months }: { months: readonly SavingsMonth[] }) {
  const navigate = useNavigate();
  const wrapper = useRef<HTMLDivElement>(null);
  const [focus, setFocus] = useState<{
    point: ChartPoint<SavingsMonth>;
    width: number;
  } | null>(null);

  const definition = useMemo(() => {
    // Beyond two years only the Januaries are labelled.
    const ticks = months
      .map(({ month }) => month)
      .filter((month) => months.length <= 25 || month.endsWith("-01"));
    return defineChart({
      marks: [
        barY(months, {
          id: "saved",
          x: "month",
          y: "saved",
          key: "month",
          fill: ({ saved, current }) =>
            (current ? currentColors : colors)[
              saved < 0 ? "overspent" : "saved"
            ],
          maxThickness: 48,
          radius: { end: 3 },
        }),
        ruleY([0], { id: "zero", stroke: "#6b7280" }),
        decorative(
          lineY(months, {
            id: "average",
            x: "month",
            y: "average",
            stroke: colors.average,
            strokeWidth: 2,
          }),
        ),
      ],
      scales: {
        x: {
          scale: scaleBand<string>()
            .domain(months.map(({ month }) => month))
            .padding(0.2),
          axis: { ticks: { values: ticks, format: tickLabel } },
        },
        y: {
          scale: scaleLinear,
          nice: true,
          grid: true,
          axis: { ticks: { format: formatWholeEuros } },
        },
      },
      // Anywhere in a month's column finds its bar, however short it is.
      focus: "nearest-x",
      focusRing: false,
      maxFocusDistance: Number.POSITIVE_INFINITY,
    });
  }, [months]);

  return (
    <div ref={wrapper} style={{ position: "relative", cursor: "pointer" }}>
      <Chart
        definition={definition}
        height={height}
        ariaLabel="Money saved each month"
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
  if (datum.uncategorised !== 0) {
    rows.push(["Uncategorised", datum.uncategorised]);
  }
  return (
    <div
      style={{
        position: "absolute",
        top: 8,
        left: x + (leftSide ? -30 : 30),
        transform: leftSide ? "translateX(-100%)" : undefined,
        pointerEvents: "none",
        background: "white",
        border: "1px solid #e5e7eb",
        borderRadius: 6,
        boxShadow: "0 2px 8px rgb(0 0 0 / 0.08)",
        padding: "4px 8px",
        font: "12px system-ui, sans-serif",
        whiteSpace: "nowrap",
      }}
    >
      <strong>{longMonth.format(firstDay(datum.month))}</strong>
      {datum.current && " so far"}
      {rows.map(([label, amount]) => (
        <CardRow key={label} label={label} amount={amount} />
      ))}
      <strong>
        <CardRow
          label={datum.saved < 0 ? "Overspent" : "Saved"}
          amount={datum.saved}
        />
      </strong>
      {datum.average !== null && (
        <CardRow label="Average of 12 months" amount={datum.average} />
      )}
    </div>
  );
}

function CardRow({ label, amount }: { label: string; amount: number }) {
  return (
    <div style={{ display: "flex", gap: 16, justifyContent: "space-between" }}>
      <span>{label}</span>
      <span>{formatChange(amount)}</span>
    </div>
  );
}
