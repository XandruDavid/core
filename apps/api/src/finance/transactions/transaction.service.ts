import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  and,
  asc,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  type SQL,
} from "drizzle-orm";
import { db } from "../../database/database.ts";
import { constraintErrors, found } from "../../database/errors.ts";
import { accounts, transactions } from "../finance.schema.ts";
import { readImportedRow } from "../bank-formats/formats.ts";
import { matching } from "./transaction-filter.ts";
import type {
  FindTransactionsQuery,
  FoundTransaction,
} from "./transaction-search.contract.ts";
import type {
  CreateTransactionInput,
  SplitInput,
  Transaction,
  UpdateTransactionInput,
} from "./transaction.contract.ts";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const errors = constraintErrors({
  transaction_account_fk: "Account not found",
  transaction_toward_account_fk: "Account not found",
  transaction_category_fk: "Category not found",
});

const splitColumns = {
  id: transactions.id,
  amount: transactions.amount,
  payee: transactions.payee,
  categoryId: transactions.categoryId,
  towardAccountId: transactions.towardAccountId,
  notes: transactions.notes,
};

// Every method takes the acting user's id first and only sees that user's transactions.
//
// A split transaction holds the full amount; its parts carry the categories and add up to it.
// Parts are changed through their transaction and share its account and date.
@Injectable()
export class TransactionService {
  // All of them, newest first.
  list(userId: string): Promise<Transaction[]> {
    return this.read(userId);
  }

  // The matching ones as an agent reads them, newest first, a page at a time.
  async find(
    userId: string,
    query: FindTransactionsQuery,
  ): Promise<{ total: number; transactions: FoundTransaction[] }> {
    const where = matching(query);
    const [total, rows] = await Promise.all([
      db.$count(transactions, whole(userId, where)),
      this.read(userId, where, query),
    ]);
    return { total, transactions: rows.map(toFound) };
  }

  async findAll(userId: string): Promise<FoundTransaction[]> {
    return (await this.read(userId)).map(toFound);
  }

  async get(userId: string, id: string): Promise<Transaction> {
    const [row] = await this.read(userId, eq(transactions.id, id));
    return found(row, "Transaction not found");
  }

  async create(
    userId: string,
    input: CreateTransactionInput,
  ): Promise<Transaction> {
    const [id = ""] = await this.createMany(userId, [input]);
    return this.get(userId, id);
  }

  // Creates all of them or none, and returns their ids.
  async createMany(
    userId: string,
    inputs: readonly CreateTransactionInput[],
  ): Promise<string[]> {
    const rows = inputs.map(({ splits = [], ...input }) => {
      if (splits.length > 0) checkSplits(input.amount, splits, input);
      checkNotOwn(input.accountId, [input, ...splits]);
      return { row: { ...input, id: input.id ?? Bun.randomUUIDv7() }, splits };
    });
    if (rows.length === 0) return [];
    await db.transaction(async (tx) => {
      await checkToward(tx, userId, inputs);
      await tx
        .insert(transactions)
        .values(rows.map(({ row }) => ({ ...row, userId })))
        .catch(errors);
      await insertSplits(
        tx,
        userId,
        rows.map(({ row, splits }) => ({ ...row, splits })),
      );
    });
    return rows.map(({ row }) => row.id);
  }

  async update(
    userId: string,
    id: string,
    input: UpdateTransactionInput,
  ): Promise<Transaction> {
    await this.updateMany(userId, [{ ...input, ids: [id] }]);
    return this.get(userId, id);
  }

  // Makes all the changes or none; each sets the same fields on all its transactions.
  async updateMany(
    userId: string,
    changes: readonly (UpdateTransactionInput & { ids: readonly string[] })[],
  ): Promise<void> {
    await db.transaction(async (tx) => {
      await checkToward(tx, userId, changes);
      for (const { ids, splits, ...fields } of changes) {
        const rows = await topLevel(tx, userId, ids);
        const parts = Map.groupBy(
          await tx
            .select({
              parentId: transactions.parentId,
              amount: transactions.amount,
            })
            .from(transactions)
            .where(partsOf(userId, ids)),
          ({ parentId }) => parentId,
        );
        // Without new parts, the current ones must still add up to a changed amount.
        for (const row of rows) {
          const rowParts = splits ?? parts.get(row.id) ?? [];
          if (rowParts.length > 0) {
            checkSplits(fields.amount ?? row.amount, rowParts, fields);
          }
          checkNotOwn(row.accountId, [fields, ...(splits ?? [])]);
        }

        const set = {
          ...fields,
          ...(splits?.length && { categoryId: null, towardAccountId: null }),
        };
        if (Object.values(set).some((value) => value !== undefined)) {
          await tx
            .update(transactions)
            .set(set)
            .where(owned(userId, ids))
            .catch(errors);
        }
        if (splits) {
          await tx.delete(transactions).where(partsOf(userId, ids));
          await insertSplits(
            tx,
            userId,
            rows.map((row) => ({
              ...row,
              date: fields.date ?? row.date,
              splits,
            })),
          );
        } else if (fields.date) {
          await tx
            .update(transactions)
            .set({ date: fields.date })
            .where(partsOf(userId, ids));
        }
      }
    });
  }

  // Deletes all of them or none; deleting a split deletes its parts.
  async remove(userId: string, ids: readonly string[]): Promise<void> {
    await db.transaction(async (tx) => {
      await topLevel(tx, userId, ids);
      await tx.delete(transactions).where(owned(userId, ids));
    });
  }

  // The matching transactions, newest first, with their parts nested in them.
  private async read(
    userId: string,
    where?: SQL,
    page: { limit?: number | undefined; offset?: number | undefined } = {},
  ): Promise<Transaction[]> {
    let query = db
      .select({
        ...splitColumns,
        accountId: transactions.accountId,
        date: transactions.date,
        reviewed: transactions.reviewed,
        importedRow: transactions.importedRow,
      })
      .from(transactions)
      .where(whole(userId, where))
      .orderBy(desc(transactions.date), desc(transactions.id))
      .$dynamic();
    if (page.limit !== undefined) query = query.limit(page.limit);
    if (page.offset !== undefined) query = query.offset(page.offset);
    const rows = await query;
    const parts = await db
      .select({ ...splitColumns, parentId: transactions.parentId })
      .from(transactions)
      .where(
        where || page.limit !== undefined
          ? partsOf(
              userId,
              rows.map(({ id }) => id),
            )
          : and(
              eq(transactions.userId, userId),
              isNotNull(transactions.parentId),
            ),
      )
      .orderBy(asc(transactions.id));

    const partsByParent = Map.groupBy(parts, ({ parentId }) => parentId);
    return rows.map((row) => ({
      ...row,
      splits: (partsByParent.get(row.id) ?? []).map((part) => ({
        id: part.id,
        amount: part.amount,
        payee: part.payee,
        categoryId: part.categoryId,
        towardAccountId: part.towardAccountId,
        notes: part.notes,
      })),
    }));
  }
}

// Whole transactions, not the parts of split ones.
const whole = (userId: string, where?: SQL) =>
  and(eq(transactions.userId, userId), isNull(transactions.parentId), where);

function toFound({ importedRow, ...rest }: Transaction): FoundTransaction {
  if (!importedRow) return { ...rest, bank: null };
  const { name, iban, reference, type } = readImportedRow(importedRow);
  return { ...rest, bank: { name, iban, reference, type } };
}

const owned = (userId: string, ids: readonly string[]) =>
  and(eq(transactions.userId, userId), inArray(transactions.id, [...ids]));

const partsOf = (userId: string, ids: readonly string[]) =>
  and(
    eq(transactions.userId, userId),
    inArray(transactions.parentId, [...ids]),
  );

// The transactions with these ids, as stored. Fails unless all are there and none is a split part.
async function topLevel(tx: Tx, userId: string, ids: readonly string[]) {
  const rows = await tx
    .select({
      id: transactions.id,
      accountId: transactions.accountId,
      date: transactions.date,
      amount: transactions.amount,
      parentId: transactions.parentId,
    })
    .from(transactions)
    .where(owned(userId, ids));
  const stored = new Set(rows.map(({ id }) => id));
  const missing = ids.find((id) => !stored.has(id));
  if (missing) throw new NotFoundException(`Transaction not found: ${missing}`);
  if (rows.some(({ parentId }) => parentId)) {
    throw new BadRequestException(
      "Change a split's parts through the transaction they split",
    );
  }
  return rows;
}

function checkSplits(
  amount: number,
  parts: readonly { amount: number }[],
  {
    categoryId,
    towardAccountId,
  }: {
    categoryId?: string | null | undefined;
    towardAccountId?: string | null | undefined;
  },
): void {
  if (parts.length < 2) {
    throw new BadRequestException("A split needs at least two parts");
  }
  if (categoryId) {
    throw new BadRequestException("A split's parts carry the categories");
  }
  if (towardAccountId) {
    throw new BadRequestException(
      "A split's parts carry the accounts they pay toward",
    );
  }
  const total = parts.reduce((sum, part) => sum + part.amount, 0);
  if (total !== amount) {
    throw new BadRequestException(
      `The parts add up to ${total}, not the transaction's ${amount}`,
    );
  }
}

// Payments can only go toward loans and assets: the balance of any other account is in its own
// transactions, so the payment would count twice.
async function checkToward(
  tx: Tx,
  userId: string,
  inputs: readonly {
    towardAccountId?: string | null | undefined;
    splits?: readonly SplitInput[] | undefined;
  }[],
): Promise<void> {
  const ids = new Set(
    inputs
      .flatMap(({ splits = [], ...input }) => [input, ...splits])
      .flatMap(({ towardAccountId }) => towardAccountId ?? []),
  );
  if (ids.size === 0) return;
  const rows = await tx
    .select({ name: accounts.name, type: accounts.type })
    .from(accounts)
    .where(and(eq(accounts.userId, userId), inArray(accounts.id, [...ids])));
  if (rows.length < ids.size) throw new NotFoundException("Account not found");
  const other = rows.find(({ type }) => type !== "loan" && type !== "asset");
  if (other) {
    throw new BadRequestException(
      `Payments can only go toward a loan or an asset, not "${other.name}"`,
    );
  }
}

// An account's own transaction already counts in its balance; also going toward it would cancel it
// out.
function checkNotOwn(
  accountId: string,
  payments: readonly { towardAccountId?: string | null | undefined }[],
): void {
  if (payments.some(({ towardAccountId }) => towardAccountId === accountId)) {
    throw new BadRequestException(
      "A payment can't go toward the account it's in",
    );
  }
}

async function insertSplits(
  tx: Tx,
  userId: string,
  parents: readonly {
    id: string;
    accountId: string;
    date: string;
    splits: readonly SplitInput[];
  }[],
): Promise<void> {
  const parts = parents.flatMap(({ id: parentId, accountId, date, splits }) =>
    splits.map((part) => ({
      ...part,
      // Generated here, so parts keep their order.
      id: part.id ?? Bun.randomUUIDv7(),
      userId,
      accountId,
      date,
      parentId,
    })),
  );
  if (parts.length === 0) return;
  await tx.insert(transactions).values(parts).catch(errors);
}
