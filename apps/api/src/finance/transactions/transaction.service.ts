import { BadRequestException, Injectable } from "@nestjs/common";
import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  lte,
  type SQL,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "../../database/database.ts";
import { constraintErrors, found } from "../../database/errors.ts";
import { accounts, transactions } from "../finance.schema.ts";
import type {
  CreateTransactionInput,
  ListTransactionsQuery,
  Split,
  SplitInput,
  Transaction,
  UpdateTransactionInput,
} from "./transaction.contract.ts";

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export interface AccountRef {
  id: string;
  onBudget: boolean;
}

const notFound = "Transaction not found";
const errors = constraintErrors({
  transaction_payee_fk: "Payee not found",
  transaction_category_fk: "Category not found",
});
const splitPartsMessage =
  "Change a split's parts through the transaction they split";

// The other side of a transfer.
const counterpart = alias(transactions, "counterpart");

const splitColumns = {
  id: transactions.id,
  amount: transactions.amount,
  payeeId: transactions.payeeId,
  categoryId: transactions.categoryId,
  notes: transactions.notes,
};

// Every method takes the acting user's id first and only sees that user's transactions.
//
// The rules, as in YNAB and Actual:
// - Categories only apply to transactions in on-budget accounts.
// - A transfer is two transactions, one per account, pointing at each other, with opposite
//   amounts. It has no payee or splits, and a category only when money leaves the budget (from
//   an on-budget to an off-budget account). Changes to one side apply to both.
// - A split transaction holds the full amount; its parts carry the categories and add up to it.
//   Parts are changed through their transaction and share its account and date.
@Injectable()
export class TransactionService {
  async list(
    userId: string,
    query: ListTransactionsQuery,
  ): Promise<Transaction[]> {
    const filters = [eq(transactions.userId, userId)];
    if (query.accountId) {
      filters.push(eq(transactions.accountId, query.accountId));
    }
    if (query.from) filters.push(gte(transactions.date, query.from));
    if (query.to) filters.push(lte(transactions.date, query.to));

    let rows = this.select(and(...filters, isNull(transactions.parentId)))
      .orderBy(desc(transactions.date), desc(transactions.id))
      .$dynamic();
    if (query.limit) rows = rows.limit(query.limit);
    // Parts share their transaction's account and date, so the same filters find them.
    const parts = await db
      .select({ ...splitColumns, parentId: transactions.parentId })
      .from(transactions)
      .where(and(...filters, isNotNull(transactions.parentId)))
      .orderBy(asc(transactions.id));

    const partsByParent = Map.groupBy(parts, ({ parentId }) => parentId);
    return (await rows).map((row) => ({
      ...row,
      splits: (partsByParent.get(row.id) ?? []).map((part) => ({
        id: part.id,
        amount: part.amount,
        payeeId: part.payeeId,
        categoryId: part.categoryId,
        notes: part.notes,
      })),
    }));
  }

  async get(userId: string, id: string): Promise<Transaction> {
    const [row] = await this.select(
      and(
        eq(transactions.userId, userId),
        eq(transactions.id, id),
        isNull(transactions.parentId),
      ),
    );
    const splits: Split[] = await db
      .select(splitColumns)
      .from(transactions)
      .where(
        and(eq(transactions.userId, userId), eq(transactions.parentId, id)),
      )
      .orderBy(asc(transactions.id));
    return { ...found(row, notFound), splits };
  }

  async create(
    userId: string,
    input: CreateTransactionInput,
  ): Promise<Transaction> {
    const account = await this.account(userId, input.accountId);
    const id = input.transferAccountId
      ? await this.createTransfer(
          userId,
          account,
          input.transferAccountId,
          input,
        )
      : await this.createRegular(userId, account, input);
    return this.get(userId, id);
  }

  async update(
    userId: string,
    id: string,
    input: UpdateTransactionInput,
  ): Promise<Transaction> {
    const current = await this.row(userId, id);
    const account = await this.account(userId, current.accountId);
    if (current.transferId) {
      await this.updateTransfer(
        userId,
        current,
        current.transferId,
        account,
        input,
      );
    } else {
      await this.updateRegular(userId, current, account, input);
    }
    return this.get(userId, id);
  }

  // Deleting either side of a transfer deletes both; deleting a split deletes its parts.
  async remove(userId: string, id: string): Promise<void> {
    const current = await this.row(userId, id);
    const ids = current.transferId ? [id, current.transferId] : [id];
    await db
      .delete(transactions)
      .where(
        and(eq(transactions.userId, userId), inArray(transactions.id, ids)),
      );
  }

  private async createRegular(
    userId: string,
    account: AccountRef,
    input: CreateTransactionInput,
  ): Promise<string> {
    const splits = input.splits ?? [];
    checkCategory(account, input.categoryId);
    if (splits.length > 0)
      checkSplits(account, input.amount, splits, input.categoryId);

    return db.transaction(async (tx) => {
      const [row] = await tx
        .insert(transactions)
        .values({
          ...(input.id && { id: input.id }),
          userId,
          accountId: account.id,
          date: input.date,
          amount: input.amount,
          payeeId: input.payeeId ?? null,
          categoryId: input.categoryId ?? null,
          notes: input.notes ?? null,
        })
        .returning({ id: transactions.id })
        .catch(errors);
      const { id } = found(row, notFound);
      await insertSplits(
        tx,
        userId,
        { id, accountId: account.id, date: input.date },
        splits,
      );
      return id;
    });
  }

  private async createTransfer(
    userId: string,
    account: AccountRef,
    otherAccountId: string,
    input: CreateTransactionInput,
  ): Promise<string> {
    if (input.payeeId || input.splits) {
      throw new BadRequestException("A transfer has no payee or splits");
    }
    const other = await this.account(userId, otherAccountId);
    if (other.id === account.id) {
      throw new BadRequestException("A transfer needs two different accounts");
    }
    checkTransferCategory(account, other, input.categoryId);

    return db.transaction(async (tx) => {
      const [first] = await tx
        .insert(transactions)
        .values({
          ...(input.id && { id: input.id }),
          userId,
          accountId: account.id,
          date: input.date,
          amount: input.amount,
          categoryId: input.categoryId ?? null,
          notes: input.notes ?? null,
        })
        .returning({ id: transactions.id })
        .catch(errors);
      const { id } = found(first, notFound);
      await addCounterparts(tx, userId, [
        {
          id,
          date: input.date,
          amount: input.amount,
          notes: input.notes ?? null,
          otherAccountId: other.id,
        },
      ]);
      return id;
    });
  }

  // Turns a regular transaction into a transfer to another account, as if it had been created
  // as one: it loses its payee, and its category unless the transfer leaves the budget. Changes
  // to its date, amount, category or notes then go through update.
  async makeTransfer(
    userId: string,
    id: string,
    otherAccountId: string,
  ): Promise<Transaction> {
    const current = await this.get(userId, id);
    if (current.transferId) {
      throw new BadRequestException("The transaction is already a transfer");
    }
    if (current.splits.length > 0) {
      throw new BadRequestException("A split can't become a transfer");
    }
    const account = await this.account(userId, current.accountId);
    const other = await this.account(userId, otherAccountId);
    if (other.id === account.id) {
      throw new BadRequestException("A transfer needs two different accounts");
    }

    await db.transaction(async (tx) => {
      await tx
        .update(transactions)
        .set({
          payeeId: null,
          ...(!categoryAllowed(account, other) && { categoryId: null }),
        })
        .where(eq(transactions.id, id));
      await addCounterparts(tx, userId, [
        { ...current, otherAccountId: other.id },
      ]);
    });
    return this.get(userId, id);
  }

  private async updateTransfer(
    userId: string,
    current: { id: string },
    otherId: string,
    account: AccountRef,
    input: UpdateTransactionInput,
  ): Promise<void> {
    if (input.payeeId || input.splits) {
      throw new BadRequestException("A transfer has no payee or splits");
    }
    if (input.categoryId) {
      const other = await this.row(userId, otherId);
      checkTransferCategory(
        account,
        await this.account(userId, other.accountId),
        input.categoryId,
      );
    }
    const { date, amount, notes, categoryId } = input;
    const side = { date, amount, notes, categoryId };
    const otherSide = {
      date,
      amount: amount === undefined ? undefined : -amount,
      notes,
    };

    await db.transaction(async (tx) => {
      if (hasValues(side)) {
        await tx
          .update(transactions)
          .set(side)
          .where(eq(transactions.id, current.id))
          .catch(errors);
      }
      if (hasValues(otherSide)) {
        await tx
          .update(transactions)
          .set(otherSide)
          .where(eq(transactions.id, otherId));
      }
    });
  }

  private async updateRegular(
    userId: string,
    current: { id: string; accountId: string; date: string; amount: number },
    account: AccountRef,
    input: UpdateTransactionInput,
  ): Promise<void> {
    const { splits, ...fields } = input;
    checkCategory(account, fields.categoryId);
    const parts = await db
      .select({ amount: transactions.amount })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.parentId, current.id),
        ),
      );
    // Without new parts, the current ones must still add up to a changed amount.
    const isSplit = splits ? splits.length > 0 : parts.length > 0;
    if (isSplit) {
      checkSplits(
        account,
        fields.amount ?? current.amount,
        splits ?? parts,
        fields.categoryId,
      );
    }
    const set = { ...fields, ...(isSplit && { categoryId: null }) };
    const parent = {
      id: current.id,
      accountId: current.accountId,
      date: fields.date ?? current.date,
    };

    await db.transaction(async (tx) => {
      if (hasValues(set)) {
        await tx
          .update(transactions)
          .set(set)
          .where(eq(transactions.id, current.id))
          .catch(errors);
      }
      if (splits) {
        await tx
          .delete(transactions)
          .where(
            and(
              eq(transactions.userId, userId),
              eq(transactions.parentId, current.id),
            ),
          );
        await insertSplits(tx, userId, parent, splits);
      } else if (fields.date) {
        await tx
          .update(transactions)
          .set({ date: fields.date })
          .where(
            and(
              eq(transactions.userId, userId),
              eq(transactions.parentId, current.id),
            ),
          );
      }
    });
  }

  // Top-level transactions (not split parts), with the other account of a transfer.
  private select(where: SQL | undefined) {
    return db
      .select({
        id: transactions.id,
        accountId: transactions.accountId,
        date: transactions.date,
        amount: transactions.amount,
        payeeId: transactions.payeeId,
        categoryId: transactions.categoryId,
        notes: transactions.notes,
        transferId: transactions.transferId,
        transferAccountId: counterpart.accountId,
        importedRow: transactions.importedRow,
      })
      .from(transactions)
      .leftJoin(counterpart, eq(counterpart.id, transactions.transferId))
      .where(where)
      .$dynamic();
  }

  // A top-level transaction as stored. Split parts are refused, since they are changed through
  // their transaction.
  private async row(userId: string, id: string) {
    const [row] = await db
      .select({
        id: transactions.id,
        accountId: transactions.accountId,
        date: transactions.date,
        amount: transactions.amount,
        parentId: transactions.parentId,
        transferId: transactions.transferId,
      })
      .from(transactions)
      .where(and(eq(transactions.userId, userId), eq(transactions.id, id)));
    const current = found(row, notFound);
    if (current.parentId) throw new BadRequestException(splitPartsMessage);
    return current;
  }

  private async account(userId: string, id: string): Promise<AccountRef> {
    const [row] = await db
      .select({ id: accounts.id, onBudget: accounts.onBudget })
      .from(accounts)
      .where(and(eq(accounts.userId, userId), eq(accounts.id, id)));
    return found(row, "Account not found");
  }
}

// Whether a transaction in this account, or a transfer from it to that one, can have a category.
export function categoryAllowed(account: AccountRef, to?: AccountRef): boolean {
  return account.onBudget && !to?.onBudget;
}

function checkCategory(
  account: AccountRef,
  categoryId: string | null | undefined,
): void {
  if (categoryId && !categoryAllowed(account)) {
    throw new BadRequestException(
      "Transactions in off-budget accounts have no category",
    );
  }
}

function checkTransferCategory(
  from: AccountRef,
  to: AccountRef,
  categoryId: string | null | undefined,
): void {
  if (categoryId && !categoryAllowed(from, to)) {
    throw new BadRequestException(
      "Only a transfer that leaves the budget, from an on-budget to an off-budget account, has a category",
    );
  }
}

function checkSplits(
  account: AccountRef,
  amount: number,
  parts: readonly { amount: number; categoryId?: string | null | undefined }[],
  categoryId: string | null | undefined,
): void {
  if (parts.length < 2) {
    throw new BadRequestException("A split needs at least two parts");
  }
  if (categoryId) {
    throw new BadRequestException("A split's parts carry the categories");
  }
  const total = parts.reduce((sum, part) => sum + part.amount, 0);
  if (total !== amount) {
    throw new BadRequestException(
      `The parts add up to ${total}, not the transaction's ${amount}`,
    );
  }
  for (const part of parts) checkCategory(account, part.categoryId);
}

async function insertSplits(
  tx: Tx,
  userId: string,
  parent: { id: string; accountId: string; date: string },
  splits: readonly SplitInput[],
): Promise<void> {
  if (splits.length === 0) return;
  await tx
    .insert(transactions)
    .values(
      splits.map((split) => ({
        ...(split.id && { id: split.id }),
        userId,
        accountId: parent.accountId,
        date: parent.date,
        parentId: parent.id,
        amount: split.amount,
        payeeId: split.payeeId ?? null,
        categoryId: split.categoryId ?? null,
        notes: split.notes ?? null,
      })),
    )
    .catch(errors);
}

// Gives each transaction its other side in another account, with the opposite amount, and links
// the two.
export async function addCounterparts(
  tx: Tx,
  userId: string,
  sides: readonly {
    id: string;
    date: string;
    amount: number;
    notes: string | null;
    otherAccountId: string;
  }[],
): Promise<void> {
  if (sides.length === 0) return;
  const counterparts = await tx
    .insert(transactions)
    .values(
      sides.map((side) => ({
        userId,
        accountId: side.otherAccountId,
        date: side.date,
        amount: -side.amount,
        notes: side.notes,
        transferId: side.id,
      })),
    )
    .returning({ id: transactions.id, transferId: transactions.transferId });
  for (const { id, transferId } of counterparts) {
    if (!transferId) continue;
    await tx
      .update(transactions)
      .set({ transferId: id })
      .where(eq(transactions.id, transferId));
  }
}

// Whether an update sets anything; Drizzle refuses an update with no values.
function hasValues(values: Record<string, unknown>): boolean {
  return Object.values(values).some((value) => value !== undefined);
}
