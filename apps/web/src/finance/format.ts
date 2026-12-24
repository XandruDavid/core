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
