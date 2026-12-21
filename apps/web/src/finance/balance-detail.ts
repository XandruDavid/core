import type { Transaction } from "api/finance/transactions/transaction.contract";
import { day, type Ledger, type TimeWindow } from "./balance-history.ts";

// Detail levels, finest first. "transaction" draws a point for every day with a transaction, so
// it's exact and never needs more points than one per day would; a period level draws one point
// per period. Each point sits at the start of its day or period and holds the balance at its end.
export const levels = ["transaction", "week", "month"] as const;
export type Level = (typeof levels)[number];

// A line's points: each is the balance in cents from its date until the next point. `period` is
// what the point stands for: a level, or the end of today. At the transaction level a point
// carries its line's transactions that day.
export interface BalancePoint {
  key: string;
  series: string;
  date: Date;
  balance: number;
  period: Level | "today";
  transactions: readonly Transaction[];
}

// Every line's transactions, and every day any line has one.
export interface BalanceHistory {
  ledgers: readonly Ledger[];
  days: readonly number[];
}

// The most points one line may draw in the window it's shown in. A line with ~1,800 points took
// the chart about 1.5s to update, and one window's detail plus its neighbours' must stay smooth.
const budget = 300;

// The start of the period after the one containing `time`.
function nextPeriod(level: Exclude<Level, "transaction">, time: number) {
  const date = new Date(time);
  const midnight = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
  );
  if (level === "week") {
    const sinceMonday = (date.getUTCDay() + 6) % 7;
    return midnight + (7 - sinceMonday) * day;
  }
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1);
}

// The index of the first time after `time`.
function after(times: readonly number[], time: number) {
  let low = 0;
  let high = times.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if ((times[middle] ?? 0) <= time) low = middle + 1;
    else high = middle;
  }
  return low;
}

// The balance once every transaction before `time` is counted.
const balanceBefore = (ledger: Ledger, time: number) =>
  ledger.balances[after(ledger.times, time - 1) - 1] ?? 0;

function pointCount(level: Level, window: TimeWindow, days: readonly number[]) {
  if (level === "transaction") {
    return 1 + after(days, window.to - 1) - after(days, window.from - 1);
  }
  let count = 1;
  for (
    let time = nextPeriod(level, window.from);
    time < window.to && count <= budget;
    time = nextPeriod(level, time)
  ) {
    count++;
  }
  return count;
}

// The finest level that fits the budget in `window`.
export const pickLevel = (window: TimeWindow, days: readonly number[]) =>
  levels.find((level) => pointCount(level, window, days) <= budget) ?? "month";

const rank = (level: Level) => levels.indexOf(level);

// Every line's points across `extent`: each detail window at its own level, wherever two
// overlap the finer one, and elsewhere the level that fits the whole extent. Showing a detail
// window's level outside the visible window lets a zoom animate without changing point counts.
// All lines share their points' dates, so hovering a date finds every line.
export function balancePoints(
  { ledgers, days }: BalanceHistory,
  extent: TimeWindow,
  details: readonly TimeWindow[],
): BalancePoint[] {
  const coarse = pickLevel(extent, days);
  const windows = details.map((window) => ({
    from: Math.max(window.from, extent.from),
    to: Math.min(window.to, extent.to),
    level: pickLevel(window, days),
  }));

  // Split the extent at every window edge, give each piece its finest covering level, and merge
  // neighbouring pieces with the same level.
  const edges = [
    ...new Set([
      extent.from,
      extent.to,
      ...windows.flatMap(({ from, to }) => [from, to]),
    ]),
  ]
    .filter((edge) => edge >= extent.from && edge <= extent.to)
    .sort((a, b) => a - b);
  const segments: { from: number; to: number; level: Level }[] = [];
  for (const [index, from] of edges.slice(0, -1).entries()) {
    const to = edges[index + 1] ?? extent.to;
    const level = windows
      .filter((window) => window.from <= from && to <= window.to)
      .reduce<Level>(
        (finest, window) =>
          rank(window.level) < rank(finest) ? window.level : finest,
        coarse,
      );
    const last = segments.at(-1);
    if (last?.level === level) last.to = to;
    else segments.push({ from, to, level });
  }

  // Each point's start and the period it stands for, shared by every line.
  const starts: { time: number; period: Level }[] = [];
  for (const { from, to, level } of segments) {
    if (level === "transaction") {
      // Holds the balance from the segment's start until its first day with a transaction.
      if (days[after(days, from - 1)] !== from) {
        starts.push({ time: from, period: level });
      }
      const end = after(days, to - 1);
      for (let index = after(days, from - 1); index < end; index++) {
        starts.push({ time: days[index] ?? from, period: level });
      }
    } else {
      for (let time = from; time < to; time = nextPeriod(level, time)) {
        starts.push({ time, period: level });
      }
    }
  }

  return ledgers.flatMap((ledger) => {
    const { series } = ledger;
    const points = starts.map(({ time, period }, index): BalancePoint => {
      const next = starts[index + 1]?.time ?? extent.to;
      return {
        key: `${series}:${time}`,
        series,
        date: new Date(time),
        balance: balanceBefore(ledger, next),
        period,
        transactions:
          period === "transaction"
            ? ledger.transactions.slice(
                after(ledger.times, time - 1),
                after(ledger.times, time),
              )
            : [],
      };
    });
    // Ends the line at the extent's right edge.
    points.push({
      key: `${series}:${extent.to}`,
      series,
      date: new Date(extent.to),
      balance: balanceBefore(ledger, extent.to),
      period: "today",
      transactions: [],
    });
    return points;
  });
}
