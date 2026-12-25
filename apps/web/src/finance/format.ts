import { firstDay } from "./dates.ts";

// How finance pages show money, given in cents, days and months.

const euros = (options: Intl.NumberFormatOptions = {}) => {
  const format = new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "EUR",
    ...options,
  });
  return (cents: number) => format.format(cents / 100);
};

export const formatMoney = euros();
// With a plus sign for money coming in.
export const formatChange = euros({ signDisplay: "exceptZero" });
export const formatWholeEuros = euros({ maximumFractionDigits: 0 });
export const formatWholeChange = euros({
  maximumFractionDigits: 0,
  signDisplay: "exceptZero",
});
// Such as €5K, where there's little room.
export const formatShortEuros = euros({ notation: "compact" });

const day = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeZone: "UTC",
});
export const formatDay = (date: Date) => day.format(date);

const month = new Intl.DateTimeFormat(undefined, {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
export const formatMonth = (date: Date) => month.format(date);

const monthName = new Intl.DateTimeFormat(undefined, {
  month: "long",
  timeZone: "UTC",
});
export const formatMonthName = (date: Date) => monthName.format(date);

const shortMonth = new Intl.DateTimeFormat(undefined, {
  month: "short",
  timeZone: "UTC",
});
// A month such as "2026-12" on a chart's axis: January as its year, the others by name.
export const formatMonthTick = (month: string) =>
  month.endsWith("-01")
    ? month.slice(0, 4)
    : shortMonth.format(firstDay(month));
