import {
  BadRequestException,
  ConflictException,
  Injectable,
} from "@nestjs/common";
import { and, asc, eq, inArray, isNull, or, sum } from "drizzle-orm";
import { db } from "../../database/database.ts";
import { constraintErrors, found } from "../../database/errors.ts";
import {
  accounts,
  loans,
  notedBalances,
  transactions,
} from "../finance.schema.ts";
import { accountChanges } from "./account-changes.shared.ts";
import type {
  Account,
  AccountWithBalance,
  CreateAccountInput,
  Loan,
  UpdateAccountInput,
} from "./account.contract.ts";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

// Tracked for net worth but kept out of the budget. Their own transactions don't tell the whole
// balance, so these can have noted balances too.
const offBudgetTypes = new Set<Account["type"]>([
  "investment",
  "asset",
  "loan",
]);

const notFound = "Account not found";
const conflict = constraintErrors({});

// Every method takes the acting user's id first and only sees that user's accounts.
@Injectable()
export class AccountService {
  list(userId: string): Promise<Account[]> {
    return this.select(userId);
  }

  async listWithBalances(userId: string): Promise<AccountWithBalance[]> {
    const [rows, sums, moves] = await Promise.all([
      this.list(userId),
      db
        .select({
          accountId: transactions.accountId,
          balance: sum(transactions.amount).mapWith(Number),
        })
        .from(transactions)
        // A split's parts repeat its amount.
        .where(
          and(eq(transactions.userId, userId), isNull(transactions.parentId)),
        )
        .groupBy(transactions.accountId),
      this.offBudgetMoves(userId),
    ]);
    const balances = new Map(sums.map((row) => [row.accountId, row.balance]));
    const own = Map.groupBy(moves, (move) => !move.parentId && move.accountId);
    const toward = Map.groupBy(moves, (move) => move.towardAccountId);
    const today = new Date().toISOString().slice(0, 10);
    return rows.map((row) => ({
      ...row,
      balance: offBudgetTypes.has(row.type)
        ? accountChanges(
            row,
            own.get(row.id) ?? [],
            toward.get(row.id) ?? [],
            today,
          ).reduce((total, { amount }) => total + amount, 0)
        : (balances.get(row.id) ?? 0),
    }));
  }

  async get(userId: string, id: string): Promise<Account> {
    const [row] = await this.select(userId, id);
    return found(row, notFound);
  }

  async create(userId: string, input: CreateAccountInput): Promise<Account> {
    checkLoan(input.type, input.loan);
    const id = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(accounts)
        .values({
          ...(input.id && { id: input.id }),
          userId,
          name: input.name,
          type: input.type,
          onBudget: input.onBudget ?? !offBudgetTypes.has(input.type),
        })
        .returning({ id: accounts.id })
        .catch(conflict);
      const created = found(row, notFound).id;
      if (input.loan) await saveLoan(tx, userId, created, input.loan);
      return created;
    });
    return this.get(userId, id);
  }

  async update(
    userId: string,
    id: string,
    { loan, ...fields }: UpdateAccountInput,
  ): Promise<Account> {
    const current = await this.get(userId, id);
    const type = fields.type ?? current.type;
    checkLoan(type, loan);
    if (type !== current.type)
      await this.checkTypeChange(userId, current, type);
    await db.transaction(async (tx) => {
      if (Object.values(fields).some((value) => value !== undefined)) {
        await tx
          .update(accounts)
          .set(fields)
          .where(and(eq(accounts.id, id), eq(accounts.userId, userId)));
      }
      if (loan) {
        await saveLoan(tx, userId, id, loan);
      } else if (loan === null || type !== "loan") {
        await tx
          .delete(loans)
          .where(and(eq(loans.accountId, id), eq(loans.userId, userId)));
      }
    });
    return this.get(userId, id);
  }

  // Notes what the account held at the end of a day, replacing that day's note; null removes it.
  async noteBalance(
    userId: string,
    id: string,
    date: string,
    balance: number | null,
  ): Promise<Account> {
    const { type } = await this.get(userId, id);
    if (balance === null) {
      await db
        .delete(notedBalances)
        .where(
          and(
            eq(notedBalances.userId, userId),
            eq(notedBalances.accountId, id),
            eq(notedBalances.date, date),
          ),
        );
    } else {
      if (!offBudgetTypes.has(type)) {
        throw new BadRequestException(
          "Balances can only be noted for investments, assets and loans",
        );
      }
      await db
        .insert(notedBalances)
        .values({ userId, accountId: id, date, balance })
        .onConflictDoUpdate({
          target: [notedBalances.accountId, notedBalances.date],
          set: { balance },
        });
    }
    return this.get(userId, id);
  }

  // Only an account without transactions, its own or payments toward it, can be deleted; others
  // can be closed.
  async remove(userId: string, id: string): Promise<void> {
    await this.get(userId, id);
    if (await this.hasTransactions(userId, id)) {
      throw new ConflictException(
        "The account has transactions; close it instead",
      );
    }
    await db
      .delete(accounts)
      .where(and(eq(accounts.id, id), eq(accounts.userId, userId)));
  }

  // The user's accounts by name, or only the one with an id.
  private async select(userId: string, id?: string): Promise<Account[]> {
    const [rows, notes] = await Promise.all([
      db
        .select({
          id: accounts.id,
          name: accounts.name,
          type: accounts.type,
          onBudget: accounts.onBudget,
          closed: accounts.closed,
          loan: {
            amount: loans.amount,
            months: loans.months,
            monthlyPayment: loans.monthlyPayment,
            firstPayment: loans.firstPayment,
          },
        })
        .from(accounts)
        .leftJoin(loans, eq(loans.accountId, accounts.id))
        .where(
          and(
            eq(accounts.userId, userId),
            id ? eq(accounts.id, id) : undefined,
          ),
        )
        .orderBy(asc(accounts.name)),
      db
        .select({
          accountId: notedBalances.accountId,
          date: notedBalances.date,
          balance: notedBalances.balance,
        })
        .from(notedBalances)
        .where(
          and(
            eq(notedBalances.userId, userId),
            id ? eq(notedBalances.accountId, id) : undefined,
          ),
        )
        .orderBy(asc(notedBalances.date)),
    ]);
    const byAccount = Map.groupBy(notes, ({ accountId }) => accountId);
    return rows.map((row) => ({
      ...row,
      notedBalances: (byAccount.get(row.id) ?? []).map(({ date, balance }) => ({
        date,
        balance,
      })),
    }));
  }

  // The transactions of the user's investments, assets and loans, and the payments toward them.
  private offBudgetMoves(userId: string) {
    const ids = db
      .select({ id: accounts.id })
      .from(accounts)
      .where(
        and(
          eq(accounts.userId, userId),
          inArray(accounts.type, [...offBudgetTypes]),
        ),
      );
    return db
      .select({
        accountId: transactions.accountId,
        towardAccountId: transactions.towardAccountId,
        parentId: transactions.parentId,
        date: transactions.date,
        amount: transactions.amount,
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          or(
            inArray(transactions.accountId, ids),
            inArray(transactions.towardAccountId, ids),
          ),
        ),
      );
  }

  // What was recorded about a loan, asset or investment must still mean something afterwards.
  private async checkTypeChange(
    userId: string,
    { id, notedBalances: notes }: Account,
    type: Account["type"],
  ): Promise<void> {
    if (notes.length > 0 && !offBudgetTypes.has(type)) {
      throw new ConflictException(
        "The account has noted balances; remove them first",
      );
    }
    if (type === "loan" || type === "asset") return;
    const [payment] = await db
      .select({ id: transactions.id })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.towardAccountId, id),
        ),
      )
      .limit(1);
    if (payment) {
      throw new ConflictException(
        "Payments go toward the account; only a loan or an asset can have those",
      );
    }
  }

  private async hasTransactions(userId: string, id: string): Promise<boolean> {
    const [row] = await db
      .select({ id: transactions.id })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          or(
            eq(transactions.accountId, id),
            eq(transactions.towardAccountId, id),
          ),
        ),
      )
      .limit(1);
    return row !== undefined;
  }
}

function checkLoan(type: Account["type"], loan: Loan | null | undefined): void {
  if (loan && type !== "loan") {
    throw new BadRequestException("Only a loan account can have loan terms");
  }
}

async function saveLoan(
  tx: Tx,
  userId: string,
  accountId: string,
  loan: Loan,
): Promise<void> {
  await tx
    .insert(loans)
    .values({ ...loan, userId, accountId })
    .onConflictDoUpdate({ target: loans.accountId, set: loan });
}
