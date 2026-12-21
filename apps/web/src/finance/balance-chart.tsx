import { defineChart, lineY } from "@tanstack/charts";
import { motion } from "@tanstack/charts/motion";
import { Chart } from "@tanstack/charts/react/core";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { scaleUtc } from "@tanstack/charts/scales/time";
import { tooltip } from "@tanstack/charts/tooltip";
import { useMemo, useState } from "react";
import { useBalanceHistory } from "./balance-history.ts";

const money = new Intl.NumberFormat(undefined, {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});
const format = (cents: number) => money.format(cents / 100);
const dateFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeZone: "UTC",
});

// Each range and how many years back it reaches; null shows everything.
const ranges = [
  ["1y", 1],
  ["5y", 5],
  ["All", null],
] as const;
type Range = (typeof ranges)[number][0];

// The library's default palette, kept here so the toggles can match each line's color.
const palette = [
  "#2563eb",
  "#f97316",
  "#10b981",
  "#8b5cf6",
  "#ec4899",
  "#06b6d4",
];

// A module-level renderer, so every render shares one spring animation owner.
const renderer = motion({
  transition: { type: "spring", stiffness: 170, damping: 22 },
});

// Balances over time: one line per account plus net worth, with a range switch and toggles.
export function BalanceChart() {
  const { series, points } = useBalanceHistory();
  const [range, setRange] = useState<Range>("1y");
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());

  const definition = useMemo(() => {
    const last = points.at(-1)?.date ?? new Date(0);
    const years = ranges.find(([key]) => key === range)?.[1];
    const start = years
      ? new Date(
          Date.UTC(
            last.getUTCFullYear() - years,
            last.getUTCMonth(),
            last.getUTCDate(),
          ),
        )
      : (points[0]?.date ?? last);

    // Every point of the shown series is passed, and the range only moves the x domain, so the
    // same paths morph between ranges instead of being replaced.
    const shown = points.filter((point) => !hidden.has(point.series));
    const visible = shown
      .filter((point) => point.date >= start)
      .map((point) => point.balance);
    const low = Math.min(0, ...visible);
    const high = Math.max(0, ...visible);

    return defineChart({
      marks: [
        lineY(shown, {
          id: "balances",
          x: "date",
          y: "balance",
          z: "series",
          key: "key",
          strokeWidth: 2,
        }),
      ],
      scales: {
        x: { scale: scaleUtc().domain([start, last]) },
        y: {
          scale: scaleLinear().domain([low, high]).nice(),
          grid: true,
          axis: { ticks: { format: format } },
        },
      },
      color: { domain: series, range: palette },
      clip: true,
      focus: "group-x",
      maxFocusDistance: Number.POSITIVE_INFINITY,
      tooltip: {
        use: tooltip,
        sort: "color-domain",
        formatGroup: (group) =>
          [
            dateFormat.format(group[0]?.datum.date),
            ...group.map(
              (point) =>
                `${point.datum.series}: ${format(point.datum.balance)}`,
            ),
          ].join("\n"),
      },
    });
  }, [points, series, range, hidden]);

  const toggle = (name: string) =>
    setHidden((current) => {
      const next = new Set(current);
      if (!next.delete(name)) next.add(name);
      return next;
    });

  return (
    <section>
      <div>
        {ranges.map(([key]) => (
          <button
            key={key}
            type="button"
            disabled={key === range}
            onClick={() => setRange(key)}
          >
            {key}
          </button>
        ))}
      </div>
      <div>
        {series.map((name, index) => (
          <label key={name} style={{ marginRight: "1rem" }}>
            <input
              type="checkbox"
              checked={!hidden.has(name)}
              onChange={() => toggle(name)}
              style={{ accentColor: palette[index % palette.length] }}
            />
            {name}
          </label>
        ))}
      </div>
      <Chart
        definition={definition}
        renderer={renderer}
        height={360}
        ariaLabel="Account balances and net worth over time"
      />
    </section>
  );
}
