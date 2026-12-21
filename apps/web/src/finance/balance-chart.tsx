import { type ChartPoint, defineChart, lineY } from "@tanstack/charts";
import { focusGuideX } from "@tanstack/charts/focus/guide";
import { motion } from "@tanstack/charts/motion";
import { Chart } from "@tanstack/charts/react/core";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { scaleUtc } from "@tanstack/charts/scales/time";
import { d3Curve } from "@tanstack/charts/d3/shape";
import { curveStepAfter } from "d3-shape";
import { useEffect, useMemo, useRef, useState } from "react";
import { BalanceCards } from "./balance-cards.tsx";
import { type BalancePoint, balancePoints } from "./balance-detail.ts";
import { type TimeWindow, useBalanceLedgers } from "./balance-history.ts";

const money = new Intl.NumberFormat(undefined, {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});
const format = (cents: number) => money.format(cents / 100);
const height = 360;

// Each range and how many months back it reaches; null shows everything.
const ranges = [
  ["1m", 1],
  ["3m", 3],
  ["1y", 12],
  ["5y", 60],
  ["All", null],
] as const;
type Range = (typeof ranges)[number][0];

function rangeWindow(range: Range, extent: TimeWindow): TimeWindow {
  const months = ranges.find(([key]) => key === range)?.[1];
  if (!months) return extent;
  const end = new Date(extent.to);
  const from = Date.UTC(
    end.getUTCFullYear(),
    end.getUTCMonth() - months,
    end.getUTCDate(),
  );
  return { from: Math.max(from, extent.from), to: extent.to };
}

// A balance holds until the next transaction, so lines step rather than slope.
const curve = d3Curve(curveStepAfter);

// The library's default palette, kept here so the toggles can match each line's color.
const palette = [
  "#2563eb",
  "#f97316",
  "#10b981",
  "#8b5cf6",
  "#ec4899",
  "#06b6d4",
];

// A module-level renderer, so every render shares one spring animation owner. Critically damped
// (damping 2√stiffness): an underdamped spring overshoots in proportion to the distance, so a
// long zoom swung the lines' ends hundreds of pixels past the plot's edges.
const renderer = motion({
  transition: { type: "spring", stiffness: 170, damping: 26 },
});

// Balances over time: one line per account plus net worth, with a range switch and toggles.
export function BalanceChart() {
  const { ledgers, days, extent } = useBalanceLedgers();
  const series = useMemo(
    () => ledgers.map((ledger) => ledger.series),
    [ledgers],
  );
  const colors = useMemo(
    () =>
      new Map(
        series.map((name, index) => [
          name,
          palette[index % palette.length] ?? "currentColor",
        ]),
      ),
    [series],
  );
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const wrapper = useRef<HTMLDivElement>(null);
  const [focus, setFocus] = useState<{
    points: readonly ChartPoint<BalancePoint>[];
    width: number;
  }>({ points: [], width: 0 });

  // A range change runs in two commits. The first adds the new range's detail while the old
  // range is still shown: off-screen, or squeezed into a sliver when zooming in, so it doesn't
  // show. The next frame moves the axes, and since the points stay the same the lines morph.
  // The previous range's detail stays until the next change, when it is too small to see.
  const [range, setRange] = useState<Range>("1y");
  const [previous, setPrevious] = useState<Range>("1y");
  const [shown, setShown] = useState<Range>("1y");
  useEffect(() => {
    if (shown === range) return;
    const frame = requestAnimationFrame(() => setShown(range));
    return () => cancelAnimationFrame(frame);
  }, [range, shown]);
  const select = (next: Range) => {
    setPrevious(shown);
    setRange(next);
  };

  const points = useMemo(
    () =>
      balancePoints({ ledgers, days }, extent, [
        rangeWindow(previous, extent),
        rangeWindow(range, extent),
      ]),
    [ledgers, days, extent, previous, range],
  );

  const definition = useMemo(() => {
    const { from, to } = rangeWindow(shown, extent);
    const lines = points.filter((point) => !hidden.has(point.series));

    // The y domain covers what's visible: each line's points in the window, and the balance it
    // holds as the window starts.
    let low = 0;
    let high = 0;
    const held = new Map<string, number>();
    for (const { series: name, date, balance } of lines) {
      const time = date.getTime();
      if (time <= from) held.set(name, balance);
      else if (time <= to) {
        low = Math.min(low, balance);
        high = Math.max(high, balance);
      }
    }
    for (const balance of held.values()) {
      low = Math.min(low, balance);
      high = Math.max(high, balance);
    }

    return defineChart({
      marks: [
        lineY(lines, {
          id: "balances",
          x: "date",
          y: "balance",
          z: "series",
          key: "key",
          curve,
          strokeWidth: 2,
        }),
        // A marker on every line at the hovered date, and a rule.
        focusGuideX(lines, {
          id: "focus",
          x: "date",
          y: "balance",
          z: "series",
          key: "key",
          match: "group",
          marker: {
            radius: 4,
            fill: (point) => colors.get(point.series) ?? "currentColor",
            stroke: "white",
            strokeWidth: 2,
          },
        }),
      ],
      scales: {
        x: { scale: scaleUtc().domain([from, to]) },
        y: {
          scale: scaleLinear().domain([low, high]).nice(),
          grid: true,
          axis: { ticks: { format: format } },
        },
      },
      color: { domain: series, range: palette },
      clip: true,
      focus: "group-x",
      focusRing: false,
      maxFocusDistance: Number.POSITIVE_INFINITY,
    });
  }, [points, series, colors, extent, shown, hidden]);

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
            onClick={() => select(key)}
          >
            {key}
          </button>
        ))}
      </div>
      <div>
        {series.map((name) => (
          <label key={name} style={{ marginRight: "1rem" }}>
            <input
              type="checkbox"
              checked={!hidden.has(name)}
              onChange={() => toggle(name)}
              style={{ accentColor: colors.get(name) }}
            />
            {name}
          </label>
        ))}
      </div>
      <div ref={wrapper} style={{ position: "relative" }}>
        <Chart
          definition={definition}
          renderer={renderer}
          height={height}
          ariaLabel="Account balances and net worth over time"
          onFocusGroupChange={(points) =>
            setFocus({ points, width: wrapper.current?.clientWidth ?? 0 })
          }
        />
        <BalanceCards
          points={focus.points}
          plotWidth={focus.width}
          plotHeight={height}
          colors={colors}
        />
      </div>
    </section>
  );
}
