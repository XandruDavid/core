import type { Loan, NotedBalance } from "./account.contract.ts";

// How an account's balance came about, worked out the same way by the API and the web app. Only
// facts are stored: transactions, loan terms and noted balances. The rest here follows from them.

export interface Payment {
  date: string;
  amount: number;
}

// One step of a balance, in cents; an account's balance is the sum of its steps.
// - transaction: one of the account's own.
// - payment: another account's transaction toward this one, which adds what the other paid.
// - loan: the debt a loan starts with.
// - interest: a month of a loan's interest and fees.
// - noted: the difference to a noted balance, such as an investment's gain.
export type AccountChange<T extends Payment> = { date: string } & (
  | { cause: "transaction" | "payment"; amount: number; transaction: T }
  | { cause: "loan" | "interest" | "noted"; amount: number }
);

const utc = (date: string) => new Date(`${date}T00:00:00Z`);

// The same day `months` later, or that month's last day.
export function addMonths(date: string, months: number): string {
  const from = utc(date);
  const year = from.getUTCFullYear();
  const month = from.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const day = Math.min(from.getUTCDate(), lastDay);
  return new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);
}

// The share of the remaining debt a month costs, such that the payments repay exactly the amount
// received: interest and fees in one rate. Found by halving, as there's no formula for it.
export function monthlyRate({ amount, months, monthlyPayment }: Loan): number {
  // What the payments are worth on the day the loan starts, at a given rate.
  const worth = (rate: number) =>
    rate === 0
      ? monthlyPayment * months
      : (monthlyPayment * (1 - (1 + rate) ** -months)) / rate;
  let low = 0;
  let high = 1;
  while (worth(high) > amount) high *= 2;
  for (let i = 0; i < 60; i++) {
    const middle = (low + high) / 2;
    if (worth(middle) > amount) low = middle;
    else high = middle;
  }
  return low;
}

// The payments of a loan still due after a day, going by its terms.
export function remainingPayments(loan: Loan, day: string): number {
  let left = 0;
  while (
    left < loan.months &&
    addMonths(loan.firstPayment, loan.months - 1 - left) > day
  ) {
    left++;
  }
  return left;
}

// Every step of an account's balance, oldest first, with interest and noted balances up to `today`.
export function accountChanges<T extends Payment>(
  {
    loan,
    notedBalances,
  }: { loan: Loan | null; notedBalances: readonly NotedBalance[] },
  transactions: readonly T[],
  paymentsToward: readonly T[],
  today: string,
): AccountChange<T>[] {
  // Within a day: a month's interest is added before the payment that covers it, and a noted
  // balance is the day's last word.
  type Event =
    | { date: string; order: 0; kind: "loan" | "interest" }
    | { date: string; order: 1; kind: "transaction" | "payment"; row: T }
    | { date: string; order: 2; kind: "noted"; balance: number };
  const events: Event[] = [
    ...transactions.map((row): Event => ({
      date: row.date,
      order: 1,
      kind: "transaction",
      row,
    })),
    ...paymentsToward.map((row): Event => ({
      date: row.date,
      order: 1,
      kind: "payment",
      row,
    })),
    ...notedBalances
      .filter(({ date }) => date <= today)
      .map(({ date, balance }): Event => ({
        date,
        order: 2,
        kind: "noted",
        balance,
      })),
  ];
  const rate = loan ? monthlyRate(loan) : 0;
  if (loan) {
    // The first payment is due a month after the money comes.
    const start = addMonths(loan.firstPayment, -1);
    if (start <= today) events.push({ date: start, order: 0, kind: "loan" });
    for (let month = 0; month < loan.months; month++) {
      const date = addMonths(loan.firstPayment, month);
      if (date <= today) events.push({ date, order: 0, kind: "interest" });
    }
  }
  events.sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order);

  const changes: AccountChange<T>[] = [];
  let balance = 0;
  for (const event of events) {
    const { date, kind } = event;
    if (kind === "transaction" || kind === "payment") {
      const { row } = event;
      const amount = kind === "payment" ? -row.amount : row.amount;
      changes.push({ date, cause: kind, amount, transaction: row });
      balance += amount;
      continue;
    }
    const amount =
      kind === "noted"
        ? event.balance - balance
        : kind === "loan"
          ? -(loan?.amount ?? 0)
          : // A debt is negative, so its cost is too; nothing once it's paid off.
            Math.round(Math.min(0, balance) * rate);
    if (amount !== 0) changes.push({ date, cause: kind, amount });
    balance += amount;
  }
  return changes;
}
