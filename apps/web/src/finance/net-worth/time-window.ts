// A span of time in UTC milliseconds; `to` is exclusive.
export interface TimeWindow {
  from: number;
  to: number;
}

export const sameWindow = (a: TimeWindow, b: TimeWindow) =>
  a.from === b.from && a.to === b.to;
