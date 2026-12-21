import { day, type Ledger, type TimeWindow } from "./balance-history.ts";

// A line's points: each is the balance in cents from its date until the next point.
export interface BalancePoint {
  key: string;
  series: string;
  date: Date;
  balance: number;
}

// Detail levels, finest first. A period level draws one point per period, at its start, holding
// the balance at its end; "transaction" draws a point after every transaction.
export const levels = ["transaction", "day", "week", "month"] as const;
export type Level = (typeof levels)[number];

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
  if (level === "day") return midnight + day;
  if (level === "week") {
    const sinceMonday = (date.getUTCDay() + 6) % 7;
    return midnight + (7 - sinceMonday) * day;
  }
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1);
}

// The index of the first transaction after `time`.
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

function pointCount(
  level: Level,
  window: TimeWindow,
  ledgers: readonly Ledger[],
) {
  if (level === "transaction") {
    const counts = ledgers.map(
      ({ times }) =>
        after(times, window.to - 1) - after(times, window.from - 1),
    );
    return 1 + Math.max(0, ...counts);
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

// The finest level whose busiest line fits the budget in `window`.
export const pickLevel = (window: TimeWindow, ledgers: readonly Ledger[]) =>
  levels.find((level) => pointCount(level, window, ledgers) <= budget) ??
  "month";

const rank = (level: Level) => levels.indexOf(level);

// Every line's points across `extent`: each detail window at its own level, wherever two
// overlap the finer one, and elsewhere the level that fits the whole extent. Showing a detail
// window's level outside the visible window lets a zoom animate without changing point counts.
export function balancePoints(
  ledgers: readonly Ledger[],
  extent: TimeWindow,
  details: readonly TimeWindow[],
): BalancePoint[] {
  const coarse = pickLevel(extent, ledgers);
  const windows = details.map((window) => ({
    from: Math.max(window.from, extent.from),
    to: Math.min(window.to, extent.to),
    level: pickLevel(window, ledgers),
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

  return ledgers.flatMap((ledger) => {
    const { series } = ledger;
    const points: BalancePoint[] = [];
    const push = (key: string, time: number, balance: number) =>
      points.push({
        key: `${series}:${key}`,
        series,
        date: new Date(time),
        balance,
      });

    for (const { from, to, level } of segments) {
      if (level === "transaction") {
        push(`start:${from}`, from, balanceBefore(ledger, from));
        const end = after(ledger.times, to - 1);
        for (let index = after(ledger.times, from - 1); index < end; index++) {
          push(
            ledger.ids[index] ?? String(index),
            ledger.times[index] ?? from,
            ledger.balances[index] ?? 0,
          );
        }
      } else {
        for (let time = from; time < to;) {
          const next = Math.min(nextPeriod(level, time), to);
          push(`${level}:${time}`, time, balanceBefore(ledger, next));
          time = next;
        }
      }
    }
    // Ends the line at the extent's right edge.
    push("end", extent.to, balanceBefore(ledger, extent.to));
    return points;
  });
}
