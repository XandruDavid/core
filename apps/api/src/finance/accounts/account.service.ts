import { ConflictException, Injectable } from "@nestjs/common";
import { and, asc, eq, isNull, sum } from "drizzle-orm";
import { db } from "../../database/database.ts";
import { constraintErrors, found } from "../../database/errors.ts";
import { accounts, transactions } from "../finance.schema.ts";
import type {
  Account,
  AccountWithBalance,
  CreateAccountInput,
  UpdateAccountInput,
} from "./account.contract.ts";

// Investments and loans are tracked for net worth but kept out of the budget.
const offBudgetTypes = new Set<Account["type"]>(["investment", "loan"]);

const notFound = "Account not found";
const conflict = constraintErrors({});

// Every method takes the acting user's id first and only sees that user's accounts.
@Injectable()
export class AccountService {
  list(userId: string): Promise<Account[]> {
    return this.select(eq(accounts.userId, userId)).orderBy(asc(accounts.name));
  }

  async listWithBalances(userId: string): Promise<AccountWithBalance[]> {
    const [rows, sums] = await Promise.all([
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
    ]);
    const balances = new Map(sums.map((row) => [row.accountId, row.balance]));
    return rows.map((row) => ({ ...row, balance: balances.get(row.id) ?? 0 }));
  }

  async get(userId: string, id: string): Promise<Account> {
    const [row] = await this.select(
      and(eq(accounts.id, id), eq(accounts.userId, userId)),
    );
    return found(row, notFound);
  }

  async create(userId: string, input: CreateAccountInput): Promise<Account> {
    const [row] = await db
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
    return this.get(userId, found(row, notFound).id);
  }

  async update(
    userId: string,
    id: string,
    input: UpdateAccountInput,
  ): Promise<Account> {
    if (Object.keys(input).length > 0) {
      await db
        .update(accounts)
        .set(input)
        .where(and(eq(accounts.id, id), eq(accounts.userId, userId)));
    }
    return this.get(userId, id);
  }

  // Only an account without transactions can be deleted; others can be closed.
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

  private select(where: ReturnType<typeof and>) {
    return db
      .select({
        id: accounts.id,
        name: accounts.name,
        type: accounts.type,
        onBudget: accounts.onBudget,
        closed: accounts.closed,
      })
      .from(accounts)
      .where(where)
      .$dynamic();
  }

  private async hasTransactions(userId: string, id: string): Promise<boolean> {
    const [row] = await db
      .select({ id: transactions.id })
      .from(transactions)
      .where(
        and(eq(transactions.userId, userId), eq(transactions.accountId, id)),
      )
      .limit(1);
    return row !== undefined;
  }
}
