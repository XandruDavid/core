import { addMonths } from "api/finance/accounts/account-changes.shared";
import { useEffect, useReducer } from "react";
import { day, isoDay, parseDay } from "../dates.ts";
import { sameWindow, type TimeWindow } from "./time-window.ts";

// Each range and how many months back it reaches; null shows everything.
export const ranges = [
  ["1m", 1],
  ["3m", 3],
  ["1y", 12],
  ["5y", 60],
  ["All", null],
] as const;

export function rangeWindow(
  months: number | null,
  extent: TimeWindow,
): TimeWindow {
  if (!months) return extent;
  const from = parseDay(addMonths(isoDay(extent.to), -months));
  return { from: Math.max(from, extent.from), to: extent.to };
}

// The shortest window the zoom and date inputs allow.
export const shortest = 7 * day;

// The window's detail and the x domain are kept apart. Moving to a new window runs in two
// commits: the first adds the new window's detail while the old one is still shown, off-screen or
// squeezed into a sliver when zooming in, so it doesn't show. The next frame moves the axes, and
// since the points stay the same the lines morph. The previous window's detail stays until the
// next move, when it is too small to see. A drag or wheel zoom previews by moving only the
// domain, without animating, and on release refines the detail where it stopped.
export interface View {
  previous: TimeWindow;
  target: TimeWindow;
  shown: TimeWindow;
  // The axes still have to move to `target`.
  pending: boolean;
  // A zoom gesture is under way.
  live: boolean;
}
// A step of a drag, wheel or keyboard zoom, and the window it's at.
export interface ZoomAction {
  type: "preview" | "commit" | "cancel";
  window: TimeWindow;
}
type ViewAction =
  ZoomAction | { type: "move"; window: TimeWindow } | { type: "show" };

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

// The part of the history the chart shows, starting with the last year. `moveTo` animates to a
// window; `zoom` follows a zoom gesture.
export function useChartView(extent: TimeWindow): {
  view: View;
  moveTo: (window: TimeWindow) => void;
  zoom: (action: ZoomAction) => void;
} {
  const [view, dispatch] = useReducer(
    viewReducer,
    rangeWindow(12, extent),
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

  return { view, moveTo, zoom: dispatch };
}
