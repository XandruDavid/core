import { BadRequestException, NotFoundException } from "@nestjs/common";
import { n26File, n26Row } from "../../../test/n26.ts";
import { useTestUsers } from "../../../test/test-users.ts";
import { AccountService } from "../accounts/account.service.ts";
import { CategoryService } from "../categories/category.service.ts";
import { CategoryGroupService } from "../categories/category-group.service.ts";
import { ImportService } from "../imports/import.service.ts";
import { PayeeService } from "../payees/payee.service.ts";
import { TransactionService } from "../transactions/transaction.service.ts";
import { RuleService } from "./rule.service.ts";

const accounts = new AccountService();
const groups = new CategoryGroupService();
const categories = new CategoryService();
const payees = new PayeeService();
const transactions = new TransactionService();
const rules = new RuleService(transactions);
const imports = new ImportService(rules);
const [alice, bob] = useTestUsers();

let n = 0;
const unique = (name: string) => `${name} ${++n}`;

async function setup(userId = alice) {
  const checking = await accounts.create(userId, {
    name: unique("N26"),
    type: "checking",
  });
  const savings = await accounts.create(userId, {
    name: unique("Savings"),
    type: "savings",
  });
  const investment = await accounts.create(userId, {
    name: unique("Trading 212"),
    type: "investment",
  });
  const group = await groups.create(userId, { name: unique("Everyday") });
  const category = async (name: string) =>
    categories.create(userId, { groupId: group.id, name: unique(name) });
  return {
    checking,
    savings,
    investment,
    rent: await category("Rent"),
    groceries: await category("Groceries"),
    investing: await category("Investing"),
    landlord: await payees.create(userId, { name: unique("Landlord") }),
  };
}

describe("RuleService", () => {
  it("creates, changes and deletes rules, showing only what they set", async () => {
    const { rent, landlord } = await setup();

    const created = await rules.create(alice, {
      conditions: { iban: { op: "is", value: "DE00 1" } },
      actions: { payeeId: landlord.id, categoryId: rent.id },
    });
    expect(created).toEqual({
      id: expect.any(String),
      conditions: { iban: { op: "is", value: "DE00 1" } },
      actions: { payeeId: landlord.id, categoryId: rent.id },
    });
    expect(await rules.list(alice)).toContainEqual(created);

    const updated = await rules.update(alice, created.id, {
      conditions: { name: { op: "contains", value: "doe" }, amountMax: 0 },
    });
    expect(updated).toEqual({
      ...created,
      conditions: { name: { op: "contains", value: "doe" }, amountMax: 0 },
    });
    // The merged rule is checked: a payee condition can't go with a payee action.
    await expect(
      rules.update(alice, created.id, { conditions: { payeeId: landlord.id } }),
    ).rejects.toThrow(BadRequestException);

    await rules.remove(alice, created.id);
    await expect(rules.get(alice, created.id)).rejects.toThrow(
      NotFoundException,
    );
  });

  it("refuses rules that can't work on any row", async () => {
    const { savings, investment, rent, investing, landlord } = await setup();
    const name = { name: { op: "is" as const, value: "x" } };

    for (const input of [
      {
        conditions: { payeeId: landlord.id },
        actions: { payeeId: landlord.id },
      },
      {
        conditions: name,
        actions: { transferAccountId: savings.id, payeeId: landlord.id },
      },
      {
        conditions: name,
        actions: { transferAccountId: savings.id, categoryId: rent.id },
      },
      { conditions: name, actions: { categoryId: rent.id, appendNotes: true } },
    ]) {
      await expect(rules.create(alice, input)).rejects.toThrow(
        BadRequestException,
      );
    }
    // Leaving the budget, a transfer can have a category.
    await rules.create(alice, {
      conditions: name,
      actions: { transferAccountId: investment.id, categoryId: investing.id },
    });
  });

  it("refers only to the user's own payees, categories and accounts", async () => {
    const own = await setup();
    const other = await setup(bob);
    const name = { name: { op: "is" as const, value: "x" } };

    for (const actions of [
      { categoryId: other.rent.id },
      { payeeId: other.landlord.id },
      { transferAccountId: other.savings.id },
    ]) {
      await expect(
        rules.create(alice, { conditions: name, actions }),
      ).rejects.toThrow(NotFoundException);
    }
    const mine = await rules.create(alice, {
      conditions: name,
      actions: { categoryId: own.rent.id },
    });
    await expect(rules.get(bob, mine.id)).rejects.toThrow(NotFoundException);
  });

  it("is deleted with the category, payee or account it refers to", async () => {
    const { rent, landlord } = await setup();
    const rule = await rules.create(alice, {
      conditions: { payeeId: landlord.id },
      actions: { categoryId: rent.id },
    });

    await categories.remove(alice, rent.id);

    await expect(rules.get(alice, rule.id)).rejects.toThrow(NotFoundException);
  });

  describe("apply", () => {
    // Rules apply to all of a user's transactions, so each test starts without any.
    beforeEach(async () => {
      for (const { id } of await rules.list(alice)) {
        await rules.remove(alice, id);
      }
    });

    const rentRow = (date: string) =>
      n26Row({
        date,
        name: "Jane  Doe",
        iban: "DE00 RENT",
        type: "Debit Transfer",
        reference: "Rent",
        amount: "-1350.00",
      });

    async function imported() {
      const fixture = await setup();
      await imports.import(alice, {
        accountId: fixture.checking.id,
        file: n26File(
          rentRow("2026-10-01"),
          rentRow("2026-11-01"),
          n26Row({ name: "REWE", amount: "-20" }),
        ),
      });
      const list = await transactions.list(alice, {
        accountId: fixture.checking.id,
      });
      const [lastRent, firstRent] = list.filter(
        ({ amount }) => amount === -135000,
      );
      if (!lastRent || !firstRent) throw new Error("Rent wasn't imported");
      return { ...fixture, lastRent, firstRent };
    }

    it("previews, then changes past transactions still as imported", async () => {
      const { checking, rent, landlord, lastRent, firstRent } =
        await imported();
      const rule = await rules.create(alice, {
        conditions: { iban: { op: "is", value: "de00 rent" } },
        actions: { payeeId: landlord.id, categoryId: rent.id },
      });
      // Changed by hand since the import.
      await transactions.update(alice, firstRent.id, { notes: "October" });

      const preview = await rules.apply(alice, {
        ruleId: rule.id,
        dryRun: true,
      });
      expect(preview).toEqual({
        changes: [lastRent, firstRent].map(({ id }) => ({
          transactionId: id,
          payeeId: landlord.id,
          categoryId: rent.id,
        })),
        conflicts: [],
      });
      expect(await transactions.get(alice, lastRent.id)).toMatchObject({
        categoryId: null,
      });

      expect(await rules.apply(alice, { accountId: checking.id })).toEqual(
        preview,
      );
      expect(await transactions.get(alice, firstRent.id)).toMatchObject({
        payeeId: landlord.id,
        categoryId: rent.id,
        notes: "October",
      });
      // Applying again changes nothing.
      expect(
        await rules.apply(alice, { accountId: checking.id }),
      ).toMatchObject({ changes: [] });
    });

    it("keeps edits made since the import, unless told to override them", async () => {
      const { checking, rent, groceries, lastRent, firstRent } =
        await imported();
      await transactions.update(alice, lastRent.id, {
        categoryId: groceries.id,
        notes: "Mine",
      });
      await rules.create(alice, {
        conditions: { name: { op: "contains", value: "jane" } },
        actions: { categoryId: rent.id, notes: "Flat" },
      });

      expect(
        await rules.apply(alice, { accountId: checking.id, dryRun: true }),
      ).toMatchObject({
        // Only the untouched one.
        changes: [
          { transactionId: firstRent.id, categoryId: rent.id, notes: "Flat" },
        ],
      });
      expect(
        await rules.apply(alice, {
          accountId: checking.id,
          from: lastRent.date,
          override: true,
        }),
      ).toMatchObject({
        changes: [
          { transactionId: lastRent.id, categoryId: rent.id, notes: "Flat" },
        ],
      });
    });

    it("turns past transactions into transfers", async () => {
      const { checking, savings, lastRent, firstRent } = await imported();
      await rules.create(alice, {
        conditions: { iban: { op: "is", value: "DE00 RENT" } },
        actions: { transferAccountId: savings.id },
      });

      await rules.apply(alice, { accountId: checking.id });

      expect(await transactions.get(alice, lastRent.id)).toMatchObject({
        transferAccountId: savings.id,
        payeeId: null,
      });
      expect(await transactions.list(alice, { accountId: savings.id })).toEqual(
        [
          expect.objectContaining({
            amount: 135000,
            transferId: lastRent.id,
          }),
          expect.objectContaining({
            amount: 135000,
            transferId: firstRent.id,
          }),
        ],
      );
    });

    it("reports fields matching rules disagree on, leaving them unchanged", async () => {
      const { checking, rent, groceries, lastRent, firstRent } =
        await imported();
      const one = await rules.create(alice, {
        conditions: { iban: { op: "is", value: "DE00 RENT" } },
        actions: { categoryId: rent.id },
      });
      const two = await rules.create(alice, {
        conditions: { amountMax: -100000 },
        actions: { categoryId: groceries.id },
      });

      expect(
        await rules.apply(alice, { ruleId: one.id, accountId: checking.id }),
      ).toEqual({
        changes: [],
        conflicts: [lastRent, firstRent].map(({ id }) => ({
          transactionId: id,
          field: "category",
          ruleIds: [one.id, two.id],
        })),
      });
    });
  });
});
