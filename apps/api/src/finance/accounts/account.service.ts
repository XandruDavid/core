import { Injectable } from "@nestjs/common";
import { and, asc, eq } from "drizzle-orm";
import { db } from "../../database/database.ts";
import { constraintErrors, found } from "../../database/errors.ts";
import { accounts } from "../finance.schema.ts";
import type {
  Account,
  CreateAccountInput,
  UpdateAccountInput,
} from "./account.contract.ts";

// The columns an account is returned with; internal ones like user_id stay out.
const columns = {
  id: accounts.id,
  name: accounts.name,
  type: accounts.type,
  onBudget: accounts.onBudget,
  closed: accounts.closed,
};

// Investments and loans are tracked for net worth but kept out of the budget.
const offBudgetTypes = new Set<Account["type"]>(["investment", "loan"]);

const notFound = "Account not found";
const conflict = constraintErrors({});

// Every method takes the acting user's id first and only sees that user's accounts.
@Injectable()
export class AccountService {
  list(userId: string): Promise<Account[]> {
    return db
      .select(columns)
      .from(accounts)
      .where(eq(accounts.userId, userId))
      .orderBy(asc(accounts.name));
  }

  async get(userId: string, id: string): Promise<Account> {
    const [row] = await db
      .select(columns)
      .from(accounts)
      .where(and(eq(accounts.id, id), eq(accounts.userId, userId)));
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
      .returning(columns)
      .catch(conflict);
    return found(row, notFound);
  }

  async update(
    userId: string,
    id: string,
    input: UpdateAccountInput,
  ): Promise<Account> {
    if (Object.keys(input).length === 0) return this.get(userId, id);
    const [row] = await db
      .update(accounts)
      .set(input)
      .where(and(eq(accounts.id, id), eq(accounts.userId, userId)))
      .returning(columns);
    return found(row, notFound);
  }

  async remove(userId: string, id: string): Promise<void> {
    const [row] = await db
      .delete(accounts)
      .where(and(eq(accounts.id, id), eq(accounts.userId, userId)))
      .returning({ id: accounts.id });
    found(row, notFound);
  }
}
