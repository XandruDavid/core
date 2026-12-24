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

  it("continues from a noted balance, showing the difference", () => {
    const deposit = { date: "2026-01-10", amount: 10_000 };
    const later = { date: "2026-03-01", amount: 5_000 };
    const changes = accountChanges(
      { loan: null, notedBalances: [{ date: "2026-02-01", balance: 12_000 }] },
      [later, deposit],
      [],
      "2026-12-01",
    );
    expect(changes).toEqual([
      {
        date: "2026-01-10",
        cause: "transaction",
        amount: 10_000,
        transaction: deposit,
      },
      { date: "2026-02-01", cause: "noted", amount: 2_000 },
      {
        date: "2026-03-01",
        cause: "transaction",
        amount: 5_000,
        transaction: later,
      },
    ]);
  });
});
