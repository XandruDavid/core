// Days are "2026-12-22" strings, and charts place them by the UTC time they start at.

// A day's length in milliseconds.
export const day = 24 * 60 * 60 * 1000;

// The UTC day a time falls on, and the time such a day starts; NaN if it's not one.
export const isoDay = (time: number) =>
  new Date(time).toISOString().slice(0, 10);
export const parseDay = (iso: string) =>
  iso ? Date.parse(`${iso}T00:00:00Z`) : Number.NaN;

// The day a month such as "2026-12" starts on.
export const firstDay = (month: string) => new Date(parseDay(`${month}-01`));

export const today = () => isoDay(Date.now());
