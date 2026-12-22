export const day = 24 * 60 * 60 * 1000;

// A span of time in UTC milliseconds; `to` is exclusive.
export interface TimeWindow {
  from: number;
  to: number;
}

export const sameWindow = (a: TimeWindow, b: TimeWindow) =>
  a.from === b.from && a.to === b.to;

// The UTC day a time falls on as "2026-12-22", and the time such a day starts; NaN if it's not one.
export const isoDay = (time: number) =>
  new Date(time).toISOString().slice(0, 10);
export const parseDay = (iso: string) =>
  iso ? Date.parse(`${iso}T00:00:00Z`) : Number.NaN;
