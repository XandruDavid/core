import type { FoundTransaction } from "../transactions/transaction-search.contract.ts";
import { reviewGroups } from "./review-groups.ts";

let n = 0;
const transaction = (
  bankName: string | null,
  amount: number,
  rest: Partial<FoundTransaction> = {},
): FoundTransaction => ({
  id: String(++n),
  accountId: "n26",
  date: "2026-12-01",
  amount,
  payee: bankName,
  categoryId: null,
  notes: null,
  reviewed: false,
  splits: [],
  bank: { name: bankName, iban: null, reference: null, type: null },
  ...rest,
});
const reviewed = (
  bankName: string,
  amount: number,
  rest: Partial<FoundTransaction>,
) => transaction(bankName, amount, { reviewed: true, ...rest });

describe("reviewGroups", () => {
  it("shows how a name was handled before, so an unusual amount stands out", () => {
    const apple = { payee: "Apple", categoryId: "subscriptions" };
    const iphone = transaction("APPLE.COM/BILL", -119900);

    expect(
      reviewGroups(
        [
          iphone,
          reviewed("APPLE.COM/BILL", -1099, { ...apple, date: "2026-11-01" }),
          // Names match whatever their case and spacing.
          reviewed("Apple.com/Bill ", -99, { ...apple, date: "2026-10-01" }),
          reviewed("APPLE.COM/BILL", -2999, {
            payee: "Apple",
            categoryId: "gifts",
          }),
          reviewed("REWE", -500, { categoryId: "groceries" }),
        ],
        {},
      ),
    ).toEqual({
      unreviewed: 1,
      groups: [
        {
          name: "APPLE.COM/BILL",
          handledBefore: [
            {
              ...apple,
              split: false,
              count: 2,
              amountMin: -1099,
              amountMax: -99,
              lastDate: "2026-11-01",
            },
            expect.objectContaining({ categoryId: "gifts", count: 1 }),
          ],
          transactions: [iphone],
        },
      ],
    });
  });

  it("returns the biggest groups first, whole, up to about the limit", () => {
    const rows = [
      transaction("Once", -1),
      ...[-1, -2, -3].map((amount) => transaction("Rewe", amount)),
      ...[-1, -2].map((amount) => transaction("Lidl", amount)),
      transaction("Elsewhere", -1, { accountId: "other" }),
    ];
    const names = (query: Parameters<typeof reviewGroups>[1]) =>
      reviewGroups(rows, query).groups.map(({ name }) => name);

    expect(names({ limit: 2 })).toEqual(["Rewe"]);
    expect(names({ limit: 5 })).toEqual(["Rewe", "Lidl"]);
    expect(names({ limit: 5, skipGroups: 1 })).toEqual([
      "Lidl",
      "Elsewhere",
      "Once",
    ]);
    expect(names({ accountId: "other" })).toEqual(["Elsewhere"]);
  });

  it("learns nothing from transactions without a name", () => {
    const { groups } = reviewGroups(
      [
        transaction(null, -1),
        transaction(null, -2, { reviewed: true, categoryId: "groceries" }),
      ],
      {},
    );
    expect(groups).toMatchObject([{ name: null, handledBefore: [] }]);
  });
});
