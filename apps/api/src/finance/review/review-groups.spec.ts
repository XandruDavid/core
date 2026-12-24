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
  towardAccountId: null,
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

const categories = ["Subscriptions", "Gifts", "Groceries"].map((name) => ({
  id: name.toLowerCase(),
  groupId: "everyday",
  name,
}));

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
        categories,
        {},
      ),
    ).toEqual({
      unreviewed: 1,
      groupCount: 1,
      groups: [
        {
          name: "APPLE.COM/BILL",
          count: 1,
          total: -119900,
          amountMin: -119900,
          amountMax: -119900,
          firstDate: "2026-12-01",
          lastDate: "2026-12-01",
          references: [],
          handledBefore: [
            {
              payee: "Apple",
              category: "Subscriptions",
              split: false,
              count: 2,
              amountMin: -1099,
              amountMax: -99,
              lastDate: "2026-11-01",
            },
            expect.objectContaining({ category: "Gifts", count: 1 }),
          ],
          suggested: [],
        },
      ],
    });
  });

  it("summarises the biggest groups first, a page at a time", () => {
    const rows = [
      transaction("Once", -1),
      ...[-1, -2, -3].map((amount) => transaction("Rewe", amount)),
      ...[-1, -2].map((amount) => transaction("Lidl", amount)),
      transaction("Elsewhere", -1, { accountId: "other" }),
    ];
    const names = (query: Parameters<typeof reviewGroups>[2]) =>
      reviewGroups(rows, categories, query).groups.map(({ name }) => name);

    expect(names({ limit: 2 })).toEqual(["Rewe", "Lidl"]);
    expect(names({ limit: 2, skipGroups: 1 })).toEqual(["Lidl", "Elsewhere"]);
    expect(names({ accountId: "other" })).toEqual(["Elsewhere"]);
    expect(reviewGroups(rows, categories, { limit: 1 })).toMatchObject({
      unreviewed: 7,
      groupCount: 4,
      groups: [{ count: 3, total: -6, amountMin: -3, amountMax: -1 }],
    });
  });

  it("returns a group's transactions when asked for it by name", () => {
    const rewe = transaction("REWE", -1);
    const { groups } = reviewGroups(
      [rewe, transaction("Lidl", -2)],
      categories,
      { names: ["rewe"] },
    );
    expect(groups).toMatchObject([{ name: "REWE", transactions: [rewe] }]);
  });

  it("shows categories saved but not confirmed yet", () => {
    const { groups } = reviewGroups(
      [
        transaction("REWE", -1, { payee: "Rewe", categoryId: "groceries" }),
        transaction("REWE", -2),
      ],
      categories,
      {},
    );
    expect(groups).toMatchObject([
      {
        count: 2,
        handledBefore: [],
        suggested: [{ payee: "Rewe", category: "Groceries", count: 1 }],
      },
    ]);
  });

  it("learns nothing from transactions without a name, and returns them in full", () => {
    const { groups } = reviewGroups(
      [
        transaction(null, -1),
        transaction(null, -2, { reviewed: true, categoryId: "groceries" }),
      ],
      categories,
      {},
    );
    expect(groups).toMatchObject([
      { name: null, handledBefore: [], transactions: [{ amount: -1 }] },
    ]);
  });
});
