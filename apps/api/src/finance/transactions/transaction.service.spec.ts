import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from "@nestjs/common";
import { useTestUsers } from "../../../test/test-users.ts";
import { AccountService } from "../accounts/account.service.ts";
import { CategoryService } from "../categories/category.service.ts";
import { CategoryGroupService } from "../categories/category-group.service.ts";
import { PayeeService } from "../payees/payee.service.ts";
import { TransactionService } from "./transaction.service.ts";

const accounts = new AccountService();
const groups = new CategoryGroupService();
const categories = new CategoryService();
const payees = new PayeeService();
const transactions = new TransactionService();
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
  const groceries = await categories.create(userId, {
    groupId: group.id,
    name: unique("Groceries"),
  });
  const household = await categories.create(userId, {
    groupId: group.id,
    name: unique("Household"),
  });
  const shop = await payees.create(userId, { name: unique("Rewe") });
  return { checking, savings, investment, groceries, household, shop };
}

// The sum of an account's transactions; split parts aren't listed, so they aren't counted twice.
const balance = async (userId: string, accountId: string) =>
  (await transactions.list(userId, { accountId })).reduce(
    (sum, { amount }) => sum + amount,
    0,
  );

describe("TransactionService", () => {
  it("records, changes and deletes a payment, keeping the balance", async () => {
    const { checking, groceries, shop } = await setup();

    const created = await transactions.create(alice, {
      accountId: checking.id,
      date: "2026-12-01",
      amount: -4250,
      payeeId: shop.id,
      categoryId: groceries.id,
      notes: "Weekly shop",
    });
    expect(created).toEqual({
      id: expect.any(String),
      accountId: checking.id,
      date: "2026-12-01",
      amount: -4250,
      payeeId: shop.id,
      categoryId: groceries.id,
      notes: "Weekly shop",
      transferId: null,
      transferAccountId: null,
      splits: [],
      importedRow: null,
    });
    expect(await balance(alice, checking.id)).toBe(-4250);

    const updated = await transactions.update(alice, created.id, {
      amount: -5000,
      categoryId: null,
    });
    expect(updated).toMatchObject({ amount: -5000, categoryId: null });
    expect(await balance(alice, checking.id)).toBe(-5000);

    await transactions.remove(alice, created.id);
    await expect(transactions.get(alice, created.id)).rejects.toThrow(
      NotFoundException,
    );
    expect(await balance(alice, checking.id)).toBe(0);
  });

  it("lists by account and date range, newest first", async () => {
    const { checking, savings } = await setup();
    const record = (accountId: string, date: string) =>
      transactions.create(alice, { accountId, date, amount: -100 });
    const early = await record(checking.id, "2026-11-01");
    const late = await record(checking.id, "2026-12-15");
    await record(checking.id, "2027-01-02");
    await record(savings.id, "2026-12-01");

    const listed = await transactions.list(alice, {
      accountId: checking.id,
      from: "2026-11-01",
      to: "2026-12-31",
    });
    expect(listed.map((t) => t.id)).toEqual([late.id, early.id]);
    expect(
      await transactions.list(alice, { accountId: checking.id, limit: 1 }),
    ).toHaveLength(1);
  });

  it("keeps categories off off-budget accounts", async () => {
    const { investment, groceries } = await setup();
    await expect(
      transactions.create(alice, {
        accountId: investment.id,
        date: "2026-12-01",
        amount: 1000,
        categoryId: groceries.id,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  describe("transfers", () => {
    it("moves money between accounts, keeping both sides in step", async () => {
      const { checking, savings } = await setup();

      const sent = await transactions.create(alice, {
        accountId: checking.id,
        date: "2026-12-01",
        amount: -20000,
        transferAccountId: savings.id,
      });
      expect(sent).toMatchObject({
        transferId: expect.any(String),
        transferAccountId: savings.id,
        payeeId: null,
        categoryId: null,
      });
      expect(await balance(alice, checking.id)).toBe(-20000);
      expect(await balance(alice, savings.id)).toBe(20000);

      const received = await transactions.get(alice, sent.transferId ?? "");
      expect(received).toMatchObject({
        accountId: savings.id,
        amount: 20000,
        transferId: sent.id,
        transferAccountId: checking.id,
      });

      // Changing either side changes both.
      await transactions.update(alice, received.id, {
        amount: 15000,
        date: "2026-12-02",
      });
      expect(await transactions.get(alice, sent.id)).toMatchObject({
        amount: -15000,
        date: "2026-12-02",
      });

      // Deleting either side deletes both.
      await transactions.remove(alice, sent.id);
      await expect(transactions.get(alice, received.id)).rejects.toThrow(
        NotFoundException,
      );
      expect(await balance(alice, savings.id)).toBe(0);
    });

    it("only has a category when money leaves the budget", async () => {
      const { checking, savings, investment, groceries } = await setup();
      const transfer = (accountId: string, transferAccountId: string) =>
        transactions.create(alice, {
          accountId,
          transferAccountId,
          date: "2026-12-01",
          amount: -1000,
          categoryId: groceries.id,
        });

      await expect(transfer(checking.id, savings.id)).rejects.toThrow(
        BadRequestException,
      );
      await expect(transfer(investment.id, checking.id)).rejects.toThrow(
        BadRequestException,
      );
      expect((await transfer(checking.id, investment.id)).categoryId).toBe(
        groceries.id,
      );
    });

    it("refuses a payee, splits, or the same account on both sides", async () => {
      const { checking, savings, shop } = await setup();
      const base = {
        accountId: checking.id,
        date: "2026-12-01",
        amount: -1000,
        transferAccountId: savings.id,
      };

      await expect(
        transactions.create(alice, { ...base, payeeId: shop.id }),
      ).rejects.toThrow(BadRequestException);
      await expect(
        transactions.create(alice, {
          ...base,
          splits: [{ amount: -500 }, { amount: -500 }],
        }),
      ).rejects.toThrow(BadRequestException);
      await expect(
        transactions.create(alice, { ...base, transferAccountId: checking.id }),
      ).rejects.toThrow(BadRequestException);
    });
    it("turns a payment into a transfer, keeping its category only if it leaves the budget", async () => {
      const { checking, savings, investment, groceries, shop } = await setup();
      const payment = (amount: number) =>
        transactions.create(alice, {
          accountId: checking.id,
          date: "2026-12-01",
          amount,
          payeeId: shop.id,
          categoryId: groceries.id,
          notes: "Monthly",
        });

      const saved = await payment(-10000);
      expect(
        await transactions.makeTransfer(alice, saved.id, savings.id),
      ).toMatchObject({
        transferAccountId: savings.id,
        payeeId: null,
        categoryId: null,
        notes: "Monthly",
      });
      expect(await balance(alice, savings.id)).toBe(10000);

      const invested = await payment(-35000);
      expect(
        await transactions.makeTransfer(alice, invested.id, investment.id),
      ).toMatchObject({ categoryId: groceries.id, payeeId: null });
      expect(await balance(alice, investment.id)).toBe(35000);

      await expect(
        transactions.makeTransfer(alice, invested.id, savings.id),
      ).rejects.toThrow("already a transfer");
      await expect(
        transactions.makeTransfer(alice, (await payment(-1)).id, checking.id),
      ).rejects.toThrow(BadRequestException);
    });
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
        expect.objectContaining({ amount: -2000, categoryId: groceries.id }),
        expect.objectContaining({
          amount: -1000,
          categoryId: household.id,
          notes: "Soap",
        }),
      ]);
      expect(await balance(alice, checking.id)).toBe(-3000);
      const listed = await transactions.list(alice, { accountId: checking.id });
      expect(listed).toEqual([created]);

      // Parts are changed through their transaction.
      const [part] = created.splits;
      await expect(
        transactions.update(alice, part?.id ?? "", { amount: -1 }),
      ).rejects.toThrow(BadRequestException);
      await expect(transactions.remove(alice, part?.id ?? "")).rejects.toThrow(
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
      await expect(
        transactions.create(alice, {
          ...base,
          categoryId: groceries.id,
          splits: [{ amount: -2000 }, { amount: -1000 }],
        }),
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

      // Parts move with their transaction's date.
      await transactions.update(alice, created.id, { date: "2026-12-05" });
      const moved = await transactions.list(alice, {
        accountId: checking.id,
        from: "2026-12-05",
      });
      expect(moved[0]?.splits).toHaveLength(2);

      // An empty list removes the split.
      const whole = await transactions.update(alice, created.id, {
        splits: [],
        categoryId: household.id,
      });
      expect(whole).toMatchObject({ splits: [], categoryId: household.id });

      // Deleting a split deletes its parts.
      const again = await transactions.update(alice, created.id, {
        splits: [{ amount: -1500 }, { amount: -1500 }],
      });
      await transactions.remove(alice, created.id);
      expect(
        await transactions.list(alice, { accountId: checking.id }),
      ).toEqual([]);
      expect(again.splits).toHaveLength(2);
    });
  });

  describe("references", () => {
    it("clears a deleted category or payee from its transactions", async () => {
      const { checking, groceries, shop } = await setup();
      const created = await transactions.create(alice, {
        accountId: checking.id,
        date: "2026-12-01",
        amount: -100,
        payeeId: shop.id,
        categoryId: groceries.id,
      });

      await categories.remove(alice, groceries.id);
      await payees.remove(alice, shop.id);
      expect(await transactions.get(alice, created.id)).toMatchObject({
        payeeId: null,
        categoryId: null,
      });
    });

    it("keeps accounts with transactions from being deleted or moving budgets", async () => {
      const { checking } = await setup();
      await transactions.create(alice, {
        accountId: checking.id,
        date: "2026-12-01",
        amount: 100,
      });

      await expect(accounts.remove(alice, checking.id)).rejects.toThrow(
        ConflictException,
      );
      await expect(
        accounts.update(alice, checking.id, { onBudget: false }),
      ).rejects.toThrow(ConflictException);
      expect(
        (await accounts.update(alice, checking.id, { closed: true })).closed,
      ).toBe(true);
    });
  });

  it("hides one user's transactions and references from another", async () => {
    const own = await setup(alice);
    const bobs = await setup(bob);
    const created = await transactions.create(alice, {
      accountId: own.checking.id,
      date: "2026-12-01",
      amount: -100,
    });

    expect(await transactions.list(bob, {})).toEqual([]);
    await expect(transactions.get(bob, created.id)).rejects.toThrow(
      NotFoundException,
    );
    await expect(
      transactions.update(bob, created.id, { amount: 1 }),
    ).rejects.toThrow(NotFoundException);
    await expect(transactions.remove(bob, created.id)).rejects.toThrow(
      NotFoundException,
    );

    // Nobody can record in, transfer to, or reference someone else's rows.
    const base = { date: "2026-12-01", amount: -100 };
    await expect(
      transactions.create(bob, { ...base, accountId: own.checking.id }),
    ).rejects.toThrow(NotFoundException);
    await expect(
      transactions.create(bob, {
        ...base,
        accountId: bobs.checking.id,
        transferAccountId: own.savings.id,
      }),
    ).rejects.toThrow(NotFoundException);
    await expect(
      transactions.create(bob, {
        ...base,
        accountId: bobs.checking.id,
        payeeId: own.shop.id,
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
