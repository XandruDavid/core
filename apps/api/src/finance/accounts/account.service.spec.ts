import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from "@nestjs/common";
import { useTestUsers } from "../../../test/test-users.ts";
import { TransactionService } from "../transactions/transaction.service.ts";
import { AccountService } from "./account.service.ts";

const service = new AccountService();
const transactions = new TransactionService();
const [alice, bob] = useTestUsers();

describe("AccountService", () => {
  it("creates, updates and deletes an account", async () => {
    const created = await service.create(alice, {
      name: "N26",
      type: "checking",
    });
    expect(created).toEqual({
      id: expect.any(String),
      name: "N26",
      type: "checking",
      onBudget: true,
      closed: false,
      loan: null,
      notedBalances: [],
    });

    const updated = await service.update(alice, created.id, { closed: true });
    expect(updated.closed).toBe(true);
    expect(await service.get(alice, created.id)).toEqual(updated);

    await service.remove(alice, created.id);
    await expect(service.get(alice, created.id)).rejects.toThrow(
      NotFoundException,
    );
  });

  it("keeps investment and loan accounts off budget unless told otherwise", async () => {
    const investment = await service.create(alice, {
      name: "Trading 212",
      type: "investment",
    });
    const loan = await service.create(alice, {
      name: "Motorcycle loan",
      type: "loan",
      onBudget: true,
    });
    expect(investment.onBudget).toBe(false);
    expect(loan.onBudget).toBe(true);
  });

  it("accepts an id chosen by the client", async () => {
    const id = crypto.randomUUID();
    const created = await service.create(alice, {
      id,
      name: "Cash",
      type: "cash",
    });
    expect(created.id).toBe(id);
  });

  it("works out a loan's debt from its terms, payments and noted balances", async () => {
    const terms = {
      amount: 120_000,
      months: 12,
      monthlyPayment: 11_000,
      firstPayment: "2020-02-01",
    };
    const checking = await service.create(alice, {
      name: "Loan payer",
      type: "checking",
    });
    const loan = await service.create(alice, {
      name: "Laptop loan",
      type: "loan",
      loan: terms,
    });
    expect(loan.loan).toEqual(terms);
    const balance = async (id: string) =>
      (await service.listWithBalances(alice)).find((a) => a.id === id)?.balance;

    const payment = await transactions.create(alice, {
      accountId: checking.id,
      date: "2020-02-01",
      amount: -11_000,
      towardAccountId: loan.id,
    });
    expect(payment).toMatchObject({
      accountId: checking.id,
      towardAccountId: loan.id,
    });
    // More than what's left of the amount received, as the unpaid debt costs interest.
    expect(await balance(loan.id)).toBeLessThan(-109_000);
    // The payment is still only an expense of the account it was made from.
    expect(await balance(checking.id)).toBe(-11_000);

    await service.noteBalance(alice, loan.id, "2021-02-01", -20_000);
    const noted = await service.noteBalance(
      alice,
      loan.id,
      "2021-02-01",
      -10_000,
    );
    expect(noted.notedBalances).toEqual([
      { date: "2021-02-01", balance: -10_000 },
    ]);
    expect(await balance(loan.id)).toBe(-10_000);
    const cleared = await service.noteBalance(
      alice,
      loan.id,
      "2021-02-01",
      null,
    );
    expect(cleared.notedBalances).toEqual([]);

    await expect(service.remove(alice, loan.id)).rejects.toThrow(
      ConflictException,
    );
    await expect(
      service.update(alice, loan.id, { type: "checking" }),
    ).rejects.toThrow(ConflictException);
    const asset = await service.update(alice, loan.id, { type: "asset" });
    expect(asset.loan).toBeNull();
    expect(await balance(loan.id)).toBe(11_000);
  });

  it("counts the parts of a split that go toward an asset", async () => {
    const checking = await service.create(alice, {
      name: "Split payer",
      type: "checking",
    });
    const asset = await service.create(alice, {
      name: "Deposit",
      type: "asset",
    });
    await transactions.create(alice, {
      accountId: checking.id,
      date: "2026-12-01",
      amount: -100_000,
      splits: [
        { amount: -70_000, towardAccountId: asset.id },
        { amount: -30_000 },
      ],
    });
    const balances = new Map(
      (await service.listWithBalances(alice)).map((a) => [a.id, a.balance]),
    );
    expect(balances.get(asset.id)).toBe(70_000);
    expect(balances.get(checking.id)).toBe(-100_000);
  });

  it("keeps terms, notes and payments to the accounts they fit", async () => {
    const checking = await service.create(alice, {
      name: "Plain",
      type: "checking",
    });
    const bobsLoan = await service.create(bob, { name: "Bob's", type: "loan" });
    const terms = {
      amount: 1000,
      months: 1,
      monthlyPayment: 1000,
      firstPayment: "2026-01-01",
    };
    await expect(
      service.update(alice, checking.id, { loan: terms }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.noteBalance(alice, checking.id, "2026-01-01", 1),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.noteBalance(alice, bobsLoan.id, "2026-01-01", 1),
    ).rejects.toThrow(NotFoundException);
    const pay = (towardAccountId: string) =>
      transactions.create(alice, {
        accountId: checking.id,
        date: "2026-01-01",
        amount: -1000,
        towardAccountId,
      });
    await expect(pay(checking.id)).rejects.toThrow(BadRequestException);
    await expect(pay(bobsLoan.id)).rejects.toThrow(NotFoundException);
  });

  it("refuses a loan's own transaction going toward it", async () => {
    const loan = await service.create(alice, { name: "Own", type: "loan" });
    const own = { accountId: loan.id, date: "2026-01-01", amount: 1000 };
    const toward = { towardAccountId: loan.id };
    await expect(
      transactions.create(alice, { ...own, ...toward }),
    ).rejects.toThrow(BadRequestException);
    const { id } = await transactions.create(alice, own);
    await expect(transactions.update(alice, id, toward)).rejects.toThrow(
      BadRequestException,
    );
    const splits = [{ amount: 600, ...toward }, { amount: 400 }];
    await expect(transactions.update(alice, id, { splits })).rejects.toThrow(
      BadRequestException,
    );
  });

  it("hides one user's accounts from another", async () => {
    const own = await service.create(alice, { name: "Mine", type: "savings" });

    expect(await service.list(bob)).not.toContainEqual(own);
    await expect(service.get(bob, own.id)).rejects.toThrow(NotFoundException);
    await expect(
      service.update(bob, own.id, { name: "Stolen" }),
    ).rejects.toThrow(NotFoundException);
    await expect(service.remove(bob, own.id)).rejects.toThrow(
      NotFoundException,
    );
    expect(await service.get(alice, own.id)).toEqual(own);
  });
});
