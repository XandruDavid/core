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
import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { BalanceCards } from "./balance-cards.tsx";
import { type BalancePoint, balancePoints } from "./balance-detail.ts";
import { day, type TimeWindow, useBalanceLedgers } from "./balance-history.ts";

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

const sameWindow = (a: TimeWindow, b: TimeWindow) =>
  a.from === b.from && a.to === b.to;

// The window's detail and the x domain are kept apart. Moving to a new window runs in two
// commits: the first adds the new window's detail while the old one is still shown, off-screen or
// squeezed into a sliver when zooming in, so it doesn't show. The next frame moves the axes, and
// since the points stay the same the lines morph. The previous window's detail stays until the
// next move, when it is too small to see. A drag or wheel zoom previews by moving only the
// domain, without animating, and on release refines the detail where it stopped.
interface View {
  previous: TimeWindow;
  target: TimeWindow;
  shown: TimeWindow;
  // The axes still have to move to `target`.
  pending: boolean;
  // A zoom gesture is under way.
  live: boolean;
}
type ViewAction =
  | { type: "move" | "preview" | "commit" | "cancel"; window: TimeWindow }
  | { type: "show" };

function viewReducer(view: View, action: ViewAction): View {
  if (action.type === "show") {
    return { ...view, shown: view.target, pending: false };
  }
  const { window } = action;
  if (action.type === "preview") return { ...view, shown: window, live: true };
  // A gesture released where it was previewed: the axes are there already.
  if (action.type === "commit" && view.live && sameWindow(window, view.shown)) {
    return { ...view, previous: view.target, target: window, live: false };
  }
  // A button, date, keyboard zoom or cancelled gesture: animate there.
  if (sameWindow(window, view.target) && sameWindow(window, view.shown)) {
    return { ...view, live: false };
  }
  return {
    previous: view.shown,
    target: window,
    shown: view.shown,
    pending: true,
    live: false,
  };
}

// The shortest window the zoom and date inputs allow.
const shortest = 7 * day;

// A date input's value for a time, and back.
const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10);
const parseDay = (value: string) =>
  value ? Date.parse(`${value}T00:00:00Z`) : Number.NaN;

// A date input for a day inside the history. While you type it shows what you typed, so a
// half-typed year like "0002" isn't replaced, and it reports only complete days in the history.
function DateField({
  label,
  value,
  extent,
  onChange,
}: {
  label: string;
  value: number;
  extent: TimeWindow;
  onChange: (time: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const last = extent.to - day;
  return (
    <label>
      {label}{" "}
      <input
        type="date"
        value={draft ?? isoDay(value)}
        min={isoDay(extent.from)}
        max={isoDay(last)}
        onChange={(event) => {
          setDraft(event.target.value);
          const time = parseDay(event.target.value);
          if (time >= extent.from && time <= last) onChange(time);
        }}
        onBlur={() => setDraft(null)}
      />
    </label>
  );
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

// Balances over time: one line per account plus net worth, with range buttons, from/to dates,
// drag and wheel zoom, and toggles.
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
  const interaction =
    useRef<ChartInteractionController<BalancePoint, Date, number>>(null);
  const [focus, setFocus] = useState<{
    points: readonly ChartPoint<BalancePoint>[];
    width: number;
  }>({ points: [], width: 0 });

  const [view, dispatch] = useReducer(
    viewReducer,
    rangeWindow("1y", extent),
    (initial) => ({
      previous: initial,
      target: initial,
      shown: initial,
      pending: false,
      live: false,
    }),
  );
  useEffect(() => {
    if (!view.pending) return;
    const frame = requestAnimationFrame(() => dispatch({ type: "show" }));
    return () => cancelAnimationFrame(frame);
  }, [view.pending]);

  // Buttons and date inputs move to a window inside the history, at least as long as the
  // zoom allows.
  const moveTo = (next: TimeWindow) => {
    const to = Math.min(extent.to, Math.max(next.to, next.from + shortest));
    const from = Math.max(extent.from, Math.min(next.from, to - shortest));
    dispatch({ type: "move", window: { from, to } });
  };

  const points = useMemo(
    () =>
      balancePoints({ ledgers, days }, extent, [view.previous, view.target]),
    [ledgers, days, extent, view.previous, view.target],
  );

  const definition = useMemo(() => {
    const { from, to } = view.shown;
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
      controls: [
        zoomX({
          window: controlledSignal<ZoomXWindow<Date>, ZoomXChange<Date>>(
            { start: new Date(from), end: new Date(to) },
            ({ start, end }, { reason }) =>
              dispatch({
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
      color: { domain: series, range: palette },
      clip: true,
      focus: "group-x",
      // The zoom surface takes the plot's pointer events, so hover is forwarded below.
      pointer: false,
      focusRing: false,
      maxFocusDistance: Number.POSITIVE_INFINITY,
    });
  }, [points, series, colors, extent, view.shown, view.live, hidden]);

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
            disabled={sameWindow(rangeWindow(key, extent), view.target)}
            onClick={() => moveTo(rangeWindow(key, extent))}
          >
            {key}
          </button>
        ))}{" "}
        <DateField
          label="From"
          value={view.target.from}
          extent={extent}
          onChange={(from) => moveTo({ from, to: view.target.to })}
        />{" "}
        <DateField
          label="to"
          value={view.target.to - day}
          extent={extent}
          onChange={(last) =>
            moveTo({ from: view.target.from, to: last + day })
          }
        />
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
          colors={colors}
        />
      </div>
    </section>
  );
}
