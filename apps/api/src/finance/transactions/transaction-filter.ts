import {
  and,
  eq,
  exists,
  gte,
  isNull,
  lte,
  notExists,
  or,
  type SQL,
  sql,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "../../database/database.ts";
import { transactions } from "../finance.schema.ts";
import type { FindTransactionsQuery } from "./transaction-search.contract.ts";

const part = alias(transactions, "part");

// The condition for a search. A split transaction is in its parts' categories, and uncategorised
// if any part is.
export function matching(query: FindTransactionsQuery): SQL | undefined {
  const { accountId, from, to, amountMin, amountMax, categoryId, reviewed } =
    query;
  return and(
    query.search ? contains(query.search) : undefined,
    accountId ? eq(transactions.accountId, accountId) : undefined,
    from ? gte(transactions.date, from) : undefined,
    to ? lte(transactions.date, to) : undefined,
    amountMin === undefined ? undefined : gte(transactions.amount, amountMin),
    amountMax === undefined ? undefined : lte(transactions.amount, amountMax),
    reviewed === undefined ? undefined : eq(transactions.reviewed, reviewed),
    categoryId
      ? or(
          eq(transactions.categoryId, categoryId),
          exists(parts(eq(part.categoryId, categoryId))),
        )
      : undefined,
    categoryId === null
      ? and(
          isNull(transactions.categoryId),
          or(notExists(parts()), exists(parts(isNull(part.categoryId)))),
        )
      : undefined,
  );
}

const parts = (where?: SQL) =>
  db
    .select({ id: part.id })
    .from(part)
    .where(
      and(
        eq(part.userId, transactions.userId),
        eq(part.parentId, transactions.id),
        where,
      ),
    );

// Looks at the imported row's values, not its headers, which are the same in every row.
function contains(search: string): SQL {
  const pattern = `%${search.replace(/[\\%_]/g, String.raw`\$&`)}%`;
  return sql`(${transactions.payee} ilike ${pattern} or ${transactions.notes} ilike ${pattern}
    or exists (select from json_each_text(${transactions.importedRow}) where value ilike ${pattern}))`;
}
