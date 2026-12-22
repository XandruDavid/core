import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from "@nestjs/common";
import type { Category } from "../categories/category.contract.ts";
import type {
  BulkUpdateInput,
  TransactionChange,
} from "./bulk-update.contract.ts";
import { partyKey, partyOf } from "./party.ts";
import type { FoundTransaction } from "./transaction-search.contract.ts";
import type { UpdateTransactionInput } from "./transaction.contract.ts";

export interface ResolvedChange {
  update: UpdateTransactionInput & { ids: string[] };
  count: number;
  total: number;
}

// Turns an agent's changes into ones by id, given all the user's transactions and categories.
// Fails if one doesn't match what the agent expects, so it can't change more than it has seen.
export function resolveChanges(
  { changes, dryRun = false }: BulkUpdateInput,
  transactions: readonly FoundTransaction[],
  categories: readonly Category[],
): ResolvedChange[] {
  const byId = new Map(transactions.map((row) => [row.id, row]));
  const unreviewed = Map.groupBy(
    transactions.filter(({ reviewed }) => !reviewed),
    (row) => partyKey(partyOf(row)),
  );
  const categoryIds = new Map(categories.map(({ id, name }) => [name, id]));

  function select({ ids, names, exceptIds = [] }: TransactionChange) {
    if (ids && !names) {
      return [...new Set(ids)].map((id) => {
        const row = byId.get(id);
        if (!row) {
          throw new NotFoundException(
            `Transaction not found: ${id}. Change a split's parts with split_transaction.`,
          );
        }
        return row;
      });
    }
    if (!names || ids) {
      throw new BadRequestException("Give each change either ids or names");
    }
    const byKey = new Map(names.map((name) => [partyKey(name), name]));
    const except = new Set(exceptIds);
    return [...byKey].flatMap(([key, name]) => {
      const rows = unreviewed.get(key);
      if (!rows) {
        throw new NotFoundException(`No unreviewed transactions for "${name}"`);
      }
      return rows.filter(({ id }) => !except.has(id));
    });
  }

  function categoryOf({ category, categoryId }: TransactionChange) {
    if (category === undefined) return categoryId;
    if (categoryId !== undefined) {
      throw new BadRequestException("Pass category or categoryId, not both");
    }
    const id = categoryIds.get(category);
    if (!id) throw new NotFoundException(`Category not found: "${category}"`);
    return id;
  }

  return changes.map((change) => {
    const {
      ids,
      names,
      exceptIds,
      expectedCount,
      category,
      categoryId,
      ...fields
    } = change;
    const rows = select({ ids, names, exceptIds });
    const count = rows.length;
    const total = rows.reduce((sum, { amount }) => sum + amount, 0);
    if (!dryRun && (names || expectedCount !== undefined)) {
      if (expectedCount !== count) {
        const label = names ? names.join(", ") : "ids";
        throw new ConflictException(
          `Nothing was saved: ${label} matches ${count} transactions adding up to ${total} cents, and expectedCount is ${expectedCount ?? "missing"}`,
        );
      }
    }
    return {
      update: {
        ...fields,
        categoryId: categoryOf({ category, categoryId }),
        ids: rows.map(({ id }) => id),
      },
      count,
      total,
    };
  });
}
