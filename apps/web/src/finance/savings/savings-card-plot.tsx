import {
  barY,
  defineChart,
  dot,
  group,
  lineY,
  ruleX,
  ruleY,
} from "@tanstack/charts";
import { motion } from "@tanstack/charts/motion";
import { Chart } from "@tanstack/charts/react/core";
import { scaleBand } from "@tanstack/charts/scales/band";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { type RefObject, useMemo, useState } from "react";
import {
  ChartColumns,
  ScrollChart,
  scrollChartMargin,
} from "@/components/scroll-chart.tsx";
import { roundTop } from "../chart-range.ts";
import { firstDay } from "../dates.ts";
import {
  formatMonth,
  formatMonthTick,
  formatShortEuros,
  formatWholeEuros,
} from "../format.ts";
import { colors, currentColors as faded } from "./month-chart.tsx";
import type { SavingsMonth } from "./monthly-savings.ts";

// How many months are in view. The half one is cut off, which shows that there are more.
const inView = 7.5;

// Shared by every render, so there's one owner of the animation.
const renderer = motion({
  transition: { type: "spring", stiffness: 170, damping: 26 },
});

// What was earned and spent each month, and saved as a line. Only the picked months have their full
// colours. The axis fits the months in view, so an expensive one doesn't flatten all the others.
export function SavingsCardPlot({
  scrollRef,
  months,
  picked,
  onPick,
}: {
  scrollRef: RefObject<HTMLDivElement | null>;
  months: readonly SavingsMonth[];
  picked: readonly SavingsMonth[];
  onPick: (month: string) => void;
}) {
  // The number of months after those in view, to the half: with a half one cut off on the right,
  // there's another on the left.
  const [after, setAfter] = useState(0);
  const shown = months.slice(
    Math.max(0, months.length - Math.ceil(after) - Math.ceil(inView)),
    months.length - Math.floor(after),
  );
  const high = roundTop(
    Math.max(...shown.flatMap(({ earned, spent }) => [earned, spent])),
  );
  // A little lower than the lowest point, which is a dot.
  const low = Math.min(0, ...shown.map(({ saved }) => saved)) * 1.2;

  const pickedMonths = useMemo(
    () => new Set(picked.map(({ month }) => month)),
    [picked],
  );
  const columns = useMemo(
    () =>
      months.map(({ month, earned, spent, saved }) => ({
        id: month,
        label: formatMonthTick(month),
        description: `${formatMonth(firstDay(month))}: earned ${formatWholeEuros(earned)}, spent ${formatWholeEuros(spent)}, saved ${formatWholeEuros(saved)}`,
      })),
    [months],
  );

  const definition = useMemo(() => {
    const bars = months.flatMap(({ month, earned, spent }) => [
      { month, part: "out" as const, amount: spent },
      { month, part: "in" as const, amount: earned },
    ]);
    const [only, ...others] = pickedMonths;
    const single = only && others.length === 0 ? only : null;
    return defineChart({
      marks: [
        ruleY([0, high], { id: "grid", stroke: "var(--border)" }),
        barY(bars, {
          id: "earned-spent",
          x: "month",
          y: "amount",
          z: "part",
          key: ({ month, part }) => `${month}:${part}`,
          layout: group({ padding: 0.05 }),
          fill: ({ month, part }) =>
            (pickedMonths.has(month) ? colors : faded)[part],
          maxThickness: 20,
          radius: { end: 4 },
        }),
        ruleX(single ? [single] : [], {
          id: "picked",
          stroke: colors.in,
          strokeOpacity: 0.55,
          strokeWidth: 2,
          strokeDasharray: "4 3",
        }),
        lineY(months, {
          id: "saved",
          x: "month",
          y: "saved",
          stroke: colors.line,
          strokeWidth: 2,
        }),
        dot(months, {
          id: "halos",
          x: "month",
          y: "saved",
          key: "month",
          r: 8.5,
          fill: colors.line,
          fillOpacity: 0.12,
        }),
        dot(months, {
          id: "dots",
          x: "month",
          y: "saved",
          key: "month",
          r: 3.5,
          fill: colors.line,
        }),
        dot(single ? months.filter(({ month }) => month === single) : [], {
          id: "picked-dot",
          x: "month",
          y: "saved",
          r: 4,
          fill: "var(--card)",
          stroke: colors.line,
          strokeWidth: 2,
        }),
      ],
      scales: {
        x: {
          // Half the space between two months is left at the ends, so that each month's column is
          // as wide as its button.
          scale: scaleBand<string>()
            .domain(months.map(({ month }) => month))
            .paddingInner(0.24)
            .paddingOuter(0.12),
          axis: false,
        },
        y: { scale: scaleLinear().domain([low, high]), axis: false },
      },
      margin: scrollChartMargin,
      // The buttons over it take the pointer and the keyboard.
      pointer: false,
      keyboard: false,
    });
  }, [months, pickedMonths, low, high]);

  return (
    <ScrollChart
      scrollRef={scrollRef}
      screens={Math.max(1, months.length / inView)}
      range={[low, high]}
      labels={[
        [formatShortEuros(high), high],
        [formatShortEuros(0), 0],
      ]}
      onScroll={(screens) => setAfter(Math.floor(screens * inView * 2) / 2)}
    >
      {(size) => (
        <>
          <Chart
            definition={definition}
            renderer={renderer}
            ariaLabel="Money earned, spent and saved each month"
            {...size}
          />
          <ChartColumns
            columns={columns}
            picked={pickedMonths}
            onPick={onPick}
          />
        </>
      )}
    </ScrollChart>
  );
}
