import {
  accountChanges,
  addMonths,
  monthlyRate,
  remainingPayments,
} from "./account-changes.shared.ts";

const loan = {
  amount: 500_000,
  months: 24,
  monthlyPayment: 22_500,
  firstPayment: "2024-01-31",
};
const total = (changes: { amount: number }[]) =>
  changes.reduce((sum, { amount }) => sum + amount, 0);
const payments = Array.from({ length: loan.months }, (_, month) => ({
  date: addMonths(loan.firstPayment, month),
  amount: -loan.monthlyPayment,
}));

describe("accountChanges", () => {
  it("keeps month ends when adding months", () => {
    expect(addMonths("2024-01-31", 1)).toBe("2024-02-29");
    expect(addMonths("2024-01-31", -1)).toBe("2023-12-31");
    expect(addMonths("2024-12-15", 2)).toBe("2025-02-15");
  });

  it("repays a loan exactly, the rest being interest and fees", () => {
    const changes = accountChanges(
      { loan, notedBalances: [] },
      [],
      payments,
      "2030-01-01",
    );
    // Cents are rounded each month.
    expect(Math.abs(total(changes))).toBeLessThan(loan.months);
    const interest = total(changes.filter(({ cause }) => cause === "interest"));
    expect(Math.abs(interest + 24 * 22_500 - 500_000)).toBeLessThan(
      loan.months,
    );
    expect(changes[0]).toEqual({
      date: "2023-12-31",
      cause: "loan",
      amount: -500_000,
    });
  });

  it("charges nothing for a loan without interest", () => {
    const free = { ...loan, monthlyPayment: 25_000, months: 20 };
    expect(monthlyRate(free)).toBeCloseTo(0, 10);
    expect(
      accountChanges({ loan: free, notedBalances: [] }, [], [], "2030-01-01"),
    ).toHaveLength(1);
  });

  it("stops at today", () => {
    const upTo = (today: string) =>
      accountChanges({ loan, notedBalances: [] }, [], [], today).map(
        ({ cause }) => cause,
      );
    expect(upTo("2023-12-30")).toEqual([]);
    expect(upTo("2024-01-30")).toEqual(["loan"]);
    expect(upTo("2024-02-29")).toEqual(["loan", "interest", "interest"]);
    expect(remainingPayments(loan, "2023-12-31")).toBe(24);
    expect(remainingPayments(loan, "2024-02-29")).toBe(22);
    expect(remainingPayments(loan, "2030-01-01")).toBe(0);
  });

  const day = (date: string, amount: number) => ({ date, amount });
  const valued = (
    notedBalances: { date: string; balance: number }[],
    ...transactions: { date: string; amount: number }[]
  ) =>
    accountChanges(
      { loan: null, notedBalances },
      transactions,
      [],
      "2026-12-01",
    ).map(({ date, cause, amount }) => [date, cause, amount]);

  it("spreads a gain over the days before a noted balance, by the money held", () => {
    // 100 for two days, then 300 for two: the second pair gains three times as much.
    expect(
      valued(
        [{ date: "2026-01-05", balance: 380 }],
        day("2026-01-01", 100),
        day("2026-01-03", 200),
        day("2026-02-01", 50),
      ),
    ).toEqual([
      ["2026-01-01", "transaction", 100],
      ["2026-01-02", "value", 10],
      ["2026-01-03", "transaction", 200],
      ["2026-01-03", "value", 10],
      ["2026-01-04", "value", 30],
      ["2026-01-05", "value", 30],
      ["2026-02-01", "transaction", 50],
    ]);
  });

  it("starts over from each noted balance, and loses exactly what was lost", () => {
    const changes = valued(
      [
        { date: "2026-01-01", balance: 1000 },
        { date: "2026-01-04", balance: 900 },
      ],
      day("2026-01-01", 600),
    );
    expect(changes).toEqual([
      ["2026-01-01", "transaction", 600],
      // Bought for more than was paid: there's no earlier day to spread it over.
      ["2026-01-01", "noted", 400],
      ["2026-01-02", "value", -33],
      ["2026-01-03", "value", -34],
      ["2026-01-04", "value", -33],
    ]);
  });

  it("gives no gain to the time before an account was emptied", () => {
    expect(
      valued(
        [{ date: "2026-06-02", balance: 110 }],
        day("2026-01-01", 500),
        day("2026-02-01", -500),
        day("2026-06-01", 100),
      ).filter(([, cause]) => cause === "value"),
    ).toEqual([["2026-06-02", "value", 10]]);
  });

  it("moves a loan with terms to its noted balance at once", () => {
    const causes = accountChanges(
      { loan, notedBalances: [{ date: "2024-03-01", balance: -400_000 }] },
      [],
      payments,
      "2024-03-01",
    ).map(({ cause }) => cause);
    expect(causes).toContain("noted");
    expect(causes).not.toContain("value");
  });
});
