import { useLiveQuery } from "@tanstack/react-db";
import type { Transaction } from "api/finance/transactions/transaction.contract";
import { useMemo } from "react";
import { accounts } from "./accounts.collection.ts";
import { categories } from "./categories.collection.ts";
import { transactions } from "./transactions.collection.ts";

// A transaction with the names its ids stand for.
export interface TransactionRow extends Transaction {
  account: string;
  category: string | null;
  // Its category, or its parts' if it's split; null for a missing one.
  categoryIds: readonly (string | null)[];
  // Everything a text search looks through, in lower case.
  text: string;
}

// Every transaction, newest first.
export function useTransactionRows(): TransactionRow[] {
  const { data: accountRows } = useLiveQuery((q) =>
    q.from({ account: accounts }),
  );
  const { data: categoryRows } = useLiveQuery((q) =>
    q.from({ category: categories }),
  );
  const { data } = useLiveQuery((q) =>
    q
      .from({ transaction: transactions })
      .orderBy(({ transaction }) => transaction.date, "desc")
      .orderBy(({ transaction }) => transaction.id, "desc"),
  );

  return useMemo(() => {
    const names = (rows: readonly { id: string; name: string }[]) =>
      new Map(rows.map(({ id, name }) => [id, name]));
    const accountNames = names(accountRows);
    const categoryNames = names(categoryRows);

    return data.map((transaction) => {
      const { splits, importedRow } = transaction;
      const isSplit = splits.length > 0;
      const categoryIds = isSplit
        ? splits.map(({ categoryId }) => categoryId)
        : [transaction.categoryId];
      const labels = categoryIds.map(
        (id) => categoryNames.get(id ?? "") ?? null,
      );
      const account = accountNames.get(transaction.accountId) ?? "";
      const category = isSplit
        ? `Split: ${labels.map((label) => label ?? "Uncategorised").join(", ")}`
        : (labels[0] ?? null);
      return {
        ...transaction,
        account,
        category,
        categoryIds,
        text: [
          account,
          category,
          transaction.payee,
          transaction.notes,
          transaction.date,
          ...splits.flatMap(({ payee, notes }) => [payee, notes]),
          (transaction.amount / 100).toFixed(2),
          // What the bank wrote, so its name for a renamed payee still finds it.
          ...Object.values(importedRow ?? {}),
        ]
          .filter(Boolean)
          .join("\n")
          .toLowerCase(),
      };
    });
  }, [accountRows, categoryRows, data]);
}
