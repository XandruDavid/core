import {
  type ChartInteractionController,
  type ChartPoint,
  defineChart,
  lineY,
} from "@tanstack/charts";
import { focusGuideX } from "@tanstack/charts/focus/guide";
import { motion } from "@tanstack/charts/motion";
import { Chart } from "@tanstack/charts/react/core";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { scaleUtc } from "@tanstack/charts/scales/time";
import { controlledSignal } from "@tanstack/charts/interaction/signal";
import {
  type ZoomXChange,
  type ZoomXWindow,
  zoomX,
} from "@tanstack/charts/interaction/zoom";
import { d3Curve } from "@tanstack/charts/d3/shape";
import { curveStepAfter } from "d3-shape";
import { useMemo, useRef, useState } from "react";
import { formatWholeEuros } from "../format.ts";
import { BalanceCards } from "./balance-cards.tsx";
import type { BalanceHistory } from "./balance-history.ts";
import { type BalancePoint, balancePoints } from "./balance-points.ts";
import { shortest, type View, type ZoomAction } from "./chart-view.ts";
import { isoDay, type TimeWindow } from "./time-window.ts";

const height = 360;

// A balance holds until the next transaction, so lines step rather than slope.
const curve = d3Curve(curveStepAfter);

// A module-level renderer, so every render shares one spring animation owner. Critically damped
// (damping 2√stiffness): an underdamped spring overshoots in proportion to the distance, so a
// long zoom swung the lines' ends hundreds of pixels past the plot's edges.
const renderer = motion({
  transition: { type: "spring", stiffness: 170, damping: 26 },
});

const seriesId = ({ series }: BalancePoint) => series.id;

// The balances to fit in the plot, zero included: each line's points in the window, and the
// balance it holds as the window starts.
function balanceRange(
  points: readonly BalancePoint[],
  { from, to }: TimeWindow,
): [number, number] {
  let low = 0;
  let high = 0;
  const include = (balance: number) => {
    low = Math.min(low, balance);
    high = Math.max(high, balance);
  };
  const held = new Map<string, number>();
  for (const { series, date, balance } of points) {
    const time = date.getTime();
    if (time <= from) held.set(series.id, balance);
    else if (time <= to) include(balance);
  }
  for (const balance of held.values()) include(balance);
  return [low, high];
}

// The lines, with drag and wheel zoom, and cards for the hovered date.
export function BalancePlot({
  history,
  view,
  hidden,
  onZoom,
}: {
  history: BalanceHistory;
  view: View;
  // The ids of the series not to draw.
  hidden: ReadonlySet<string>;
  // Keep it stable: a new one rebuilds the chart.
  onZoom: (action: ZoomAction) => void;
}) {
  const wrapper = useRef<HTMLDivElement>(null);
  const interaction =
    useRef<ChartInteractionController<BalancePoint, Date, number>>(null);
  const [focus, setFocus] = useState<{
    points: readonly ChartPoint<BalancePoint>[];
    width: number;
  }>({ points: [], width: 0 });

  const points = useMemo(
    () => balancePoints(history, [view.previous, view.target]),
    [history, view.previous, view.target],
  );

  const definition = useMemo(() => {
    const { ledgers, extent } = history;
    const { from, to } = view.shown;
    const lines = points.filter(({ series }) => !hidden.has(series.id));

    return defineChart({
      marks: [
        lineY(lines, {
          id: "balances",
          x: "date",
          y: "balance",
          z: seriesId,
          key: "key",
          curve,
          strokeWidth: 2,
        }),
        // A marker on every line at the hovered date, and a rule.
        focusGuideX(lines, {
          id: "focus",
          x: "date",
          y: "balance",
          z: seriesId,
          key: "key",
          match: "group",
          marker: {
            radius: 4,
            fill: ({ series }) => series.color,
            stroke: "white",
            strokeWidth: 2,
          },
        }),
      ],
      scales: {
        x: { scale: scaleUtc().domain([from, to]) },
        y: {
          scale: scaleLinear().domain(balanceRange(lines, view.shown)).nice(),
          grid: true,
          axis: { ticks: { format: formatWholeEuros } },
        },
      },
      controls: [
        zoomX({
          window: controlledSignal<ZoomXWindow<Date>, ZoomXChange<Date>>(
            { start: new Date(from), end: new Date(to) },
            ({ start, end }, { reason }) =>
              onZoom({
                type: reason.type,
                window: { from: start.getTime(), to: end.getTime() },
              }),
          ),
          extent: [new Date(extent.from), new Date(extent.to)],
          scaleExtent: [1, Math.max(1, (extent.to - extent.from) / shortest)],
          // Ctrl or ⌘ with the wheel, or a trackpad pinch, zooms; plain scrolling scrolls the page.
          wheelActivation: "modifier",
          ariaLabel: "Zoom and pan the balance history",
          format: (date) => isoDay(date.getTime()),
        }),
      ],
      ...(view.live && { motion: false }),
      color: {
        domain: ledgers.map(({ series }) => series.id),
        range: ledgers.map(({ series }) => series.color),
      },
      clip: true,
      focus: "group-x",
      // The zoom surface takes the plot's pointer events, so hover is forwarded below.
      pointer: false,
      focusRing: false,
      maxFocusDistance: Number.POSITIVE_INFINITY,
    });
  }, [history, points, view.shown, view.live, hidden, onZoom]);

  return (
    <div
      ref={wrapper}
      style={{ position: "relative" }}
      // Idle hover inspects the date under the pointer; a drag pans instead. The chart clears
      // datum focus whenever the pointer moves over a control like the zoom surface, so this
      // listens as the event bubbles past the chart, after that has happened.
      onPointerMove={(event) => {
        const controller = interaction.current;
        if (!controller) return;
        controller.setControlledFocus(
          event.buttons === 0
            ? controller.resolvePointer(event.clientX, event.clientY)
            : null,
        );
      }}
      onPointerLeave={() => interaction.current?.setControlledFocus(null)}
    >
      <Chart
        definition={definition}
        renderer={renderer}
        height={height}
        ariaLabel="Account balances and net worth over time"
        onRender={(context) => {
          interaction.current = context.interaction;
        }}
        onFocusGroupChange={(points) =>
          setFocus({ points, width: wrapper.current?.clientWidth ?? 0 })
        }
      />
      <BalanceCards
        points={focus.points}
        plotWidth={focus.width}
        plotHeight={height}
      />
    </div>
  );
}
