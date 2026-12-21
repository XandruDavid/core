import { ConflictException, Injectable } from "@nestjs/common";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { db } from "../../database/database.ts";
import { constraintErrors, found } from "../../database/errors.ts";
import { accounts, transactions } from "../finance.schema.ts";
import type {
  Account,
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
    return this.select(userId, eq(accounts.userId, userId)).orderBy(
      asc(accounts.name),
    );
  }

  async get(userId: string, id: string): Promise<Account> {
    const [row] = await this.select(
      userId,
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

  // Whether an account counts towards the budget is fixed once it has transactions, since their
  // categories depend on it.
  async update(
    userId: string,
    id: string,
    input: UpdateAccountInput,
  ): Promise<Account> {
    const current = await this.get(userId, id);
    if (
      input.onBudget !== undefined &&
      input.onBudget !== current.onBudget &&
      (await this.hasTransactions(userId, id))
    ) {
      throw new ConflictException(
        "An account with transactions can't move on or off budget",
      );
    }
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

  // Accounts with their balance: the sum of their transactions, not counting split parts, whose
  // parent already holds the full amount.
  private select(userId: string, where: ReturnType<typeof and>) {
    const balances = db
      .select({
        accountId: transactions.accountId,
        balance: sql<string>`sum(${transactions.amount})`.as("balance"),
      })
      .from(transactions)
      .where(
        and(eq(transactions.userId, userId), isNull(transactions.parentId)),
      )
      .groupBy(transactions.accountId)
      .as("balances");
    return db
      .select({
        id: accounts.id,
        name: accounts.name,
        type: accounts.type,
        onBudget: accounts.onBudget,
        closed: accounts.closed,
        balance: sql`coalesce(${balances.balance}, 0)`.mapWith(Number),
      })
      .from(accounts)
      .leftJoin(balances, eq(balances.accountId, accounts.id))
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
