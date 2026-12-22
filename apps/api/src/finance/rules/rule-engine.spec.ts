import type { ImportedFields } from "../imports/import-format.ts";
import { evaluate, notesFor } from "./rule-engine.ts";
import type { Rule } from "./rule.contract.ts";

const row: ImportedFields = {
  date: "2026-11-01",
  amount: -1099,
  name: "APPLE.COM/BILL",
  iban: null,
  reference: null,
  type: "Presentment",
};
const none = () => undefined;
let n = 0;
const rule = (
  conditions: Rule["conditions"],
  actions: Rule["actions"],
): Rule => ({ id: `rule-${++n}`, conditions, actions });

describe("evaluate", () => {
  it("matches text case-insensitively, by is or contains, and amounts inclusively", () => {
    const rules = [
      rule(
        { name: { op: "is", value: "apple.com/bill" } },
        { payeeId: "apple" },
      ),
      rule({ name: { op: "contains", value: "APPLE" } }, { categoryId: "fun" }),
      rule({ iban: { op: "is", value: "DE00" } }, { notes: "never" }),
      rule({ amountMin: -1099, amountMax: -1000 }, { transferAccountId: "x" }),
      rule({ amountMin: -1000 }, { notes: "too small" }),
    ];
    expect(evaluate(rules, row, none)).toEqual({
      payeeId: "apple",
      categoryId: "fun",
      transferAccountId: "x",
      matched: [rules[0]?.id, rules[1]?.id, rules[3]?.id],
      conflicts: [],
    });
  });

  it("lets rules match on the payee earlier rules set, or the one named like the row", () => {
    const rename = rule(
      { name: { op: "contains", value: "apple" } },
      { payeeId: "apple" },
    );
    const byPayee = rule({ payeeId: "apple" }, { categoryId: "streaming" });
    const byNamedPayee = rule({ payeeId: "raw" }, { categoryId: "other" });

    expect(evaluate([byPayee, rename], row, none)).toMatchObject({
      payeeId: "apple",
      categoryId: "streaming",
    });
    expect(
      evaluate([byNamedPayee], row, (name) =>
        name === "APPLE.COM/BILL" ? "raw" : undefined,
      ),
    ).toMatchObject({ categoryId: "other" });
    expect(evaluate([byPayee], row, none)).toEqual({
      matched: [],
      conflicts: [],
    });
  });

  it("leaves a field unset when matching rules disagree, and agreeing rules are fine", () => {
    const rules = [
      rule({ type: { op: "is", value: "presentment" } }, { categoryId: "a" }),
      rule({ name: { op: "contains", value: "apple" } }, { categoryId: "b" }),
      rule({ amountMax: 0 }, { payeeId: "apple", notes: "x" }),
      rule(
        { amountMax: 0 },
        { payeeId: "apple", notes: "x", appendNotes: true },
      ),
    ];
    expect(evaluate(rules, row, none)).toEqual({
      payeeId: "apple",
      matched: rules.map(({ id }) => id),
      conflicts: [
        { field: "category", ruleIds: [rules[0]?.id, rules[1]?.id] },
        { field: "notes", ruleIds: [rules[2]?.id, rules[3]?.id] },
      ],
    });
  });

  it("sets or appends notes", () => {
    const set = evaluate(
      [rule({ amountMax: 0 }, { notes: "Trip" })],
      row,
      none,
    );
    const append = evaluate(
      [rule({ amountMax: 0 }, { notes: "Trip", appendNotes: true })],
      row,
      none,
    );
    expect(notesFor(set, "Ref")).toBe("Trip");
    expect(notesFor(append, "Ref")).toBe("Ref Trip");
    expect(notesFor(append, null)).toBe("Trip");
    expect(notesFor({ matched: [], conflicts: [] }, "Ref")).toBe("Ref");
  });
});
