import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from "@nestjs/common";
import { useTestUsers } from "../../../test/test-users.ts";
import { AccountService } from "../accounts/account.service.ts";
import { CategoryService } from "../categories/category.service.ts";
import { CategoryGroupService } from "../categories/category-group.service.ts";
import { TransactionService } from "./transaction.service.ts";
import type { FindTransactionsQuery } from "./transaction-search.contract.ts";

const accounts = new AccountService();
const groups = new CategoryGroupService();
const categories = new CategoryService(groups);
const transactions = new TransactionService();
const [alice, bob] = useTestUsers();

let n = 0;
const unique = (name: string) => `${name} ${++n}`;

async function setup(userId = alice) {
  const checking = await accounts.create(userId, {
    name: unique("N26"),
    type: "checking",
  });
  const group = await groups.create(userId, { name: unique("Everyday") });
  const groceries = await categories.create(userId, {
    groupId: group.id,
    name: unique("Groceries"),
  });
  const household = await categories.create(userId, {
    groupId: group.id,
    name: unique("Household"),
  });
  return { checking, groceries, household };
}

const inAccount = async (accountId: string) =>
  (await transactions.list(alice)).filter((t) => t.accountId === accountId);
const balance = async (accountId: string) =>
  (await inAccount(accountId)).reduce((sum, { amount }) => sum + amount, 0);

describe("TransactionService", () => {
  it("records, changes and deletes a payment, keeping the balance", async () => {
    const { checking, groceries } = await setup();

    const created = await transactions.create(alice, {
      accountId: checking.id,
      date: "2026-12-01",
      amount: -4250,
      payee: "Rewe",
      categoryId: groceries.id,
      notes: "Weekly shop",
    });
    expect(created).toEqual({
      id: expect.any(String),
      accountId: checking.id,
      date: "2026-12-01",
      amount: -4250,
      payee: "Rewe",
      categoryId: groceries.id,
      towardAccountId: null,
      notes: "Weekly shop",
      reviewed: true,
      splits: [],
      importedRow: null,
    });
    expect(await balance(checking.id)).toBe(-4250);

    const updated = await transactions.update(alice, created.id, {
      amount: -5000,
      categoryId: null,
    });
    expect(updated).toMatchObject({
      amount: -5000,
      categoryId: null,
      payee: "Rewe",
    });
    expect(await balance(checking.id)).toBe(-5000);

    await transactions.remove(alice, [created.id]);
    await expect(transactions.get(alice, created.id)).rejects.toThrow(
      NotFoundException,
    );
    expect(await balance(checking.id)).toBe(0);
  });

  it("lists newest first", async () => {
    const { checking } = await setup();
    const [early, late] = await transactions.createMany(
      alice,
      ["2026-11-01", "2026-12-15"].map((date) => ({
        accountId: checking.id,
        date,
        amount: -100,
      })),
    );
    expect((await inAccount(checking.id)).map((t) => t.id)).toEqual([
      late,
      early,
    ]);
  });

  it("changes and deletes many at once, all or none", async () => {
    const { checking, groceries, household } = await setup();
    const base = { accountId: checking.id, date: "2026-12-01", amount: -100 };
    const [a = "", b = "", c = ""] = await transactions.createMany(alice, [
      base,
      base,
      base,
    ]);

    await transactions.updateMany(alice, [
      { ids: [a, b], payee: "Rewe", categoryId: groceries.id },
      { ids: [c], categoryId: household.id },
    ]);
    const decided = [
      { id: c, payee: null, categoryId: household.id },
      { id: b, payee: "Rewe", categoryId: groceries.id },
      { id: a, payee: "Rewe", categoryId: groceries.id },
    ];
    expect(await inAccount(checking.id)).toMatchObject(decided);

    const missing = crypto.randomUUID();
    await expect(
      transactions.updateMany(alice, [
        { ids: [a], payee: "Lidl" },
        { ids: [b, missing], payee: "Lidl" },
      ]),
    ).rejects.toThrow(NotFoundException);
    await expect(transactions.remove(alice, [a, missing])).rejects.toThrow(
      NotFoundException,
    );
    expect(await inAccount(checking.id)).toMatchObject(decided);

    await transactions.remove(alice, [a, b]);
    expect(await inAccount(checking.id)).toHaveLength(1);
  });

  it("finds by text, dates, amount, category and review state, a page at a time", async () => {
    const { checking, groceries, household } = await setup();
    const accountId = checking.id;
    const [rewe = "", split = "", cash = ""] = await transactions.createMany(
      alice,
      [
        {
          accountId,
          date: "2026-12-01",
          amount: -4250,
          payee: "Rewe",
          categoryId: groceries.id,
        },
        {
          accountId,
          date: "2026-12-02",
          amount: -3000,
          notes: "100% wool",
          splits: [
            { amount: -2000, categoryId: household.id },
            { amount: -1000 },
          ],
        },
        { accountId, date: "2026-12-03", amount: 5000, reviewed: false },
      ],
    );
    const find = async (query: FindTransactionsQuery) =>
      (
        await transactions.find(alice, { accountId, ...query })
      ).transactions.map(({ id }) => id);

    expect(await find({})).toEqual([cash, split, rewe]);
    expect(await find({ search: "rEW" })).toEqual([rewe]);
    // Wildcards are plain text.
    expect(await find({ search: "0% w" })).toEqual([split]);
    expect(await find({ search: "%" })).toEqual([split]);
    expect(await find({ from: "2026-12-02", to: "2026-12-02" })).toEqual([
      split,
    ]);
    expect(await find({ amountMin: -3000, amountMax: 0 })).toEqual([split]);
    expect(await find({ categoryId: groceries.id })).toEqual([rewe]);
    // A split is found by its parts' categories, or by a part without one.
    expect(await find({ categoryId: household.id })).toEqual([split]);
    expect(await find({ categoryId: null })).toEqual([cash, split]);
    expect(await find({ reviewed: false })).toEqual([cash]);

    const page = await transactions.find(alice, {
      accountId,
      limit: 1,
      offset: 1,
    });
    expect(page.total).toBe(3);
    expect(page.transactions).toMatchObject([
      { id: split, splits: [{ amount: -2000 }, { amount: -1000 }] },
    ]);
    expect((await transactions.find(bob, { search: "rewe" })).total).toBe(0);
  });

  describe("splits", () => {
    it("holds the full amount while its parts carry the categories", async () => {
      const { checking, groceries, household } = await setup();

      const created = await transactions.create(alice, {
        accountId: checking.id,
        date: "2026-12-01",
        amount: -3000,
        splits: [
          { amount: -2000, categoryId: groceries.id },
          { amount: -1000, categoryId: household.id, notes: "Soap" },
        ],
      });
      expect(created.categoryId).toBeNull();
      expect(created.splits).toEqual([
        {
          id: expect.any(String),
          amount: -2000,
          payee: null,
          categoryId: groceries.id,
          towardAccountId: null,
          notes: null,
        },
        expect.objectContaining({
          amount: -1000,
          categoryId: household.id,
          notes: "Soap",
        }),
      ]);
      expect(await balance(checking.id)).toBe(-3000);
      expect(await inAccount(checking.id)).toEqual([created]);

      // Parts are changed through their transaction.
      const part = created.splits[0]?.id ?? "";
      await expect(
        transactions.update(alice, part, { amount: -1 }),
      ).rejects.toThrow(BadRequestException);
      await expect(transactions.remove(alice, [part])).rejects.toThrow(
        BadRequestException,
      );
    });

    it("refuses parts that don't add up, or a category on the whole", async () => {
      const { checking, groceries } = await setup();
      const base = {
        accountId: checking.id,
        date: "2026-12-01",
        amount: -3000,
      };

      await expect(
        transactions.create(alice, {
          ...base,
          splits: [{ amount: -2000 }, { amount: -500 }],
        }),
      ).rejects.toThrow(BadRequestException);
      const splits = [{ amount: -2000 }, { amount: -1000 }];
      await expect(
        transactions.create(alice, {
          ...base,
          categoryId: groceries.id,
          splits,
        }),
      ).rejects.toThrow(BadRequestException);
      const { id } = await transactions.create(alice, { ...base, splits });
      await expect(
        transactions.update(alice, id, { categoryId: groceries.id }),
      ).rejects.toThrow(BadRequestException);
    });

    it("replaces, keeps in step and removes parts", async () => {
      const { checking, groceries, household } = await setup();
      const created = await transactions.create(alice, {
        accountId: checking.id,
        date: "2026-12-01",
        amount: -3000,
        categoryId: groceries.id,
      });

      // Splitting moves the category to the parts.
      const split = await transactions.update(alice, created.id, {
        splits: [
          { amount: -1000, categoryId: groceries.id },
          { amount: -2000, categoryId: household.id },
        ],
      });
      expect(split.categoryId).toBeNull();
      expect(split.splits).toHaveLength(2);

      // The parts must still add up to a new amount.
      await expect(
        transactions.update(alice, created.id, { amount: -4000 }),
      ).rejects.toThrow(BadRequestException);
      // Other changes leave them alone.
      expect(
        await transactions.update(alice, created.id, {
          date: "2026-12-05",
          payee: "Rewe",
        }),
      ).toEqual({ ...split, date: "2026-12-05", payee: "Rewe" });

      // An empty list removes the split.
      const whole = await transactions.update(alice, created.id, {
        splits: [],
        categoryId: household.id,
      });
      expect(whole).toMatchObject({ splits: [], categoryId: household.id });

      // Deleting a split deletes its parts.
      await transactions.update(alice, created.id, {
        splits: [{ amount: -1500 }, { amount: -1500 }],
      });
      await transactions.remove(alice, [created.id]);
      expect(await inAccount(checking.id)).toEqual([]);
    });
  });

  it("leaves a deleted category's transactions uncategorised", async () => {
    const { checking, groceries } = await setup();
    const created = await transactions.create(alice, {
      accountId: checking.id,
      date: "2026-12-01",
      amount: -100,
      categoryId: groceries.id,
    });

    await categories.remove(alice, groceries.id);
    expect((await transactions.get(alice, created.id)).categoryId).toBeNull();
  });

  it("keeps an account with transactions from being deleted, not from changing", async () => {
    const { checking } = await setup();
    await transactions.create(alice, {
      accountId: checking.id,
      date: "2026-12-01",
      amount: 100,
    });

    await expect(accounts.remove(alice, checking.id)).rejects.toThrow(
      ConflictException,
    );
    expect(
      await accounts.update(alice, checking.id, {
        onBudget: false,
        closed: true,
      }),
    ).toMatchObject({ onBudget: false, closed: true });
  });

  it("hides one user's transactions and references from another", async () => {
    const own = await setup(alice);
    const bobs = await setup(bob);
    const base = { date: "2026-12-01", amount: -100 };
    const created = await transactions.create(alice, {
      ...base,
      accountId: own.checking.id,
    });

    expect(await transactions.list(bob)).toEqual([]);
    await expect(transactions.get(bob, created.id)).rejects.toThrow(
      NotFoundException,
    );
    await expect(
      transactions.update(bob, created.id, { amount: 1 }),
    ).rejects.toThrow(NotFoundException);
    await expect(transactions.remove(bob, [created.id])).rejects.toThrow(
      NotFoundException,
    );

    // Nobody can record in, or reference, someone else's rows.
    await expect(
      transactions.create(bob, { ...base, accountId: own.checking.id }),
    ).rejects.toThrow(NotFoundException);
    await expect(
      transactions.create(bob, {
        ...base,
        accountId: bobs.checking.id,
        categoryId: own.groceries.id,
      }),
    ).rejects.toThrow(NotFoundException);
    await expect(
      transactions.create(bob, {
        ...base,
        accountId: bobs.checking.id,
        splits: [
          { amount: -50, categoryId: own.groceries.id },
          { amount: -50 },
        ],
      }),
    ).rejects.toThrow(NotFoundException);
  });
});
