import type { BulkUpdateInput } from "./bulk-update.contract.ts";
import { resolveChanges } from "./bulk-update.ts";
import type { FoundTransaction } from "./transaction-search.contract.ts";

const transaction = (
  id: string,
  name: string,
  rest: Partial<FoundTransaction> = {},
): FoundTransaction => ({
  id,
  accountId: "n26",
  date: "2026-12-01",
  amount: -100,
  payee: name,
  categoryId: null,
  towardAccountId: null,
  notes: null,
  reviewed: false,
  splits: [],
  bank: { name, iban: null, reference: null, type: null },
  ...rest,
});

const rows = [
  transaction("a", "ALDI SUED"),
  transaction("b", "ALDI  SUeD", { payee: "Aldi", amount: -50 }),
  transaction("done", "ALDI SUED", { reviewed: true }),
  transaction("c", "Lidl"),
];
const categories = [{ id: "groceries", groupId: "food", name: "Groceries" }];
const resolve = (
  change: BulkUpdateInput["changes"][number],
  dryRun?: boolean,
) => resolveChanges({ changes: [change], dryRun }, rows, categories);

describe("resolveChanges", () => {
  it("matches a name's unreviewed transactions, whatever its case and spacing", () => {
    expect(
      resolve({
        names: ["Aldi Sued", "ALDI SUeD"],
        expectedCount: 2,
        payee: "ALDI",
        category: "Groceries",
      }),
    ).toEqual([
      {
        update: { ids: ["a", "b"], payee: "ALDI", categoryId: "groceries" },
        count: 2,
        total: -150,
      },
    ]);
  });

  it("leaves out the exceptions", () => {
    expect(
      resolve({
        names: ["ALDI SUED", "Lidl"],
        exceptIds: ["b"],
        expectedCount: 2,
      })[0]?.update.ids,
    ).toEqual(["a", "c"]);
  });

  it("refuses names without the right count, except in a dry run", () => {
    const names = ["ALDI SUED"];
    expect(() => resolve({ names })).toThrow("expectedCount is missing");
    expect(() => resolve({ names, expectedCount: 3 })).toThrow(
      "ALDI SUED matches 2 transactions adding up to -150 cents, and expectedCount is 3",
    );
    expect(resolve({ names }, true)).toMatchObject([{ count: 2 }]);
  });

  it("changes reviewed transactions only by id, and needs no count for ids", () => {
    expect(resolve({ ids: ["done", "a", "a"] })).toMatchObject([
      { update: { ids: ["done", "a"] }, count: 2 },
    ]);
  });

  it("refuses a change it can't resolve", () => {
    expect(() => resolve({ payee: "Everything" })).toThrow(
      "either ids or names",
    );
    expect(() => resolve({ ids: ["a"], names: ["Lidl"] })).toThrow(
      "either ids or names",
    );
    expect(() => resolve({ names: ["Rewe"] })).toThrow(
      'No unreviewed transactions for "Rewe"',
    );
    expect(() => resolve({ ids: ["nope"] })).toThrow("not found: nope");
    expect(() => resolve({ ids: ["a"], category: "Food" })).toThrow(
      'Category not found: "Food"',
    );
    expect(() =>
      resolve({ ids: ["a"], category: "Groceries", categoryId: null }),
    ).toThrow("not both");
  });
});
