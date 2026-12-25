import {
  areaY,
  type ChartPoint,
  defineChart,
  lineY,
  ruleY,
} from "@tanstack/charts";
import { d3Curve } from "@tanstack/charts/d3/shape";
import { decorative } from "@tanstack/charts/mark/decorative";
import { Chart } from "@tanstack/charts/react";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { scaleUtc } from "@tanstack/charts/scales/time";
import { curveMonotoneX } from "d3-shape";
import { useMemo, useState } from "react";
import { ChartDot, ChartRule } from "@/components/chart-overlay.tsx";
import { ScrollChart, scrollChartMargin } from "@/components/scroll-chart.tsx";
import { roundTop } from "../chart-range.ts";
import { parseDay } from "../dates.ts";
import { formatShortEuros } from "../format.ts";
import type { NetWorth, Part } from "./net-worth-parts.ts";

export const colors: Record<Part, string> = {
  cash: "var(--money-in)",
  assets: "var(--assets)",
  debt: "var(--money-out)",
};

// How many points are in view after the first: two years of every third month.
const inView = 8;

const curve = d3Curve(curveMonotoneX);

const area = {
  x: "date",
  curve,
  fillOpacity: 0.33,
} as const;

// Cash and assets stacked up from zero, debt down from it, and the net worth as a line.
export function NetWorthCardPlot({
  points,
  onHover,
}: {
  points: readonly NetWorth[];
  onHover: (point: NetWorth | null) => void;
}) {
  const [focus, setFocus] = useState<ChartPoint<NetWorth> | null>(null);

  const low = Math.min(0, ...points.map(({ debt }) => debt));
  const high = roundTop(
    Math.max(...points.map(({ cash, assets }) => cash + assets)),
  );

  const definition = useMemo(() => {
    const times = points.map(({ date }) => date.getTime());
    const from = new Date(Math.min(...times));
    const to = new Date(Math.max(...times));
    const years: Date[] = [];
    for (let year = from.getUTCFullYear() + 1; ; year++) {
      const start = new Date(parseDay(`${year}-01-01`));
      if (start > to) break;
      years.push(start);
    }
    return defineChart({
      marks: [
        ruleY([0, high], { id: "grid", stroke: "var(--border)" }),
        decorative(
          areaY(points, {
            ...area,
            id: "cash",
            y1: 0,
            y2: "cash",
            fill: colors.cash,
          }),
        ),
        decorative(
          areaY(points, {
            ...area,
            id: "assets",
            y1: "cash",
            y2: ({ cash, assets }) => cash + assets,
            fill: colors.assets,
          }),
        ),
        decorative(
          areaY(points, {
            ...area,
            id: "debt",
            y1: 0,
            y2: "debt",
            fill: colors.debt,
          }),
        ),
        lineY(points, {
          id: "total",
          x: "date",
          y: "total",
          curve,
          stroke: "var(--foreground)",
          strokeWidth: 2,
        }),
      ],
      scales: {
        x: {
          scale: scaleUtc().domain([from, to]),
          axis: {
            line: false,
            ticks: {
              values: years,
              format: (date: Date) => String(date.getUTCFullYear()),
              line: false,
            },
            tickLabels: { fontSize: 11, anchor: "start", dx: 4, opacity: 1 },
          },
        },
        y: { scale: scaleLinear().domain([low, high]), axis: false },
      },
      margin: scrollChartMargin,
      focus: "nearest-x",
      focusRing: false,
      maxFocusDistance: Number.POSITIVE_INFINITY,
    });
  }, [points, low, high]);

  return (
    <ScrollChart
      screens={Math.max(1, (points.length - 1) / inView)}
      range={[low, high]}
      labels={[
        [formatShortEuros(high), high],
        [formatShortEuros(0), 0],
      ]}
    >
      {(size) => (
        <>
          <Chart
            definition={definition}
            ariaLabel="Cash, assets, debt and net worth over time"
            className="text-muted-foreground"
            onFocusChange={(point) => {
              setFocus(point);
              onHover(point?.datum ?? null);
            }}
            {...size}
          />
          {focus && (
            <>
              <ChartRule
                x={focus.x}
                height={size.height - scrollChartMargin.bottom}
              />
              <ChartDot x={focus.x} y={focus.y} color="var(--foreground)" />
            </>
          )}
        </>
      )}
    </ScrollChart>
  );
}
