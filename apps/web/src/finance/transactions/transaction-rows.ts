import { useLiveQuery } from "@tanstack/react-db";
import type { Transaction } from "api/finance/transactions/transaction.contract";
import { useMemo } from "react";
import { accounts } from "../accounts/accounts.collection.ts";
import { useCategoryNames } from "../categories/category-names.ts";
import { transactions } from "./transactions.collection.ts";

// A transaction with the names its ids stand for.
export interface TransactionRow extends Transaction {
  account: string;
  category: string | null;
  // Its account, and the loans or assets it's a payment for.
  accountIds: readonly string[];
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
  const categoryNames = useCategoryNames();
  const { data } = useLiveQuery((q) =>
    q
      .from({ transaction: transactions })
      .orderBy(({ transaction }) => transaction.date, "desc")
      .orderBy(({ transaction }) => transaction.id, "desc"),
  );

  return useMemo(() => {
    const accountNames = new Map(accountRows.map(({ id, name }) => [id, name]));

    return data.map((transaction) => {
      const { splits, importedRow } = transaction;
      const isSplit = splits.length > 0;
      const parts = isSplit ? splits : [transaction];
      const labels = parts.map(({ categoryId, towardAccountId }) => {
        const name = categoryNames.get(categoryId ?? "") ?? null;
        const toward = accountNames.get(towardAccountId ?? "");
        return toward ? `${name ?? "Uncategorised"} → ${toward}` : name;
      });
      const account = accountNames.get(transaction.accountId) ?? "";
      const category = isSplit
        ? `Split: ${labels.map((label) => label ?? "Uncategorised").join(", ")}`
        : (labels[0] ?? null);
      return {
        ...transaction,
        account,
        category,
        accountIds: [
          transaction.accountId,
          ...parts.flatMap(({ towardAccountId }) => towardAccountId ?? []),
        ],
        categoryIds: parts.map(({ categoryId }) => categoryId),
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
  }, [accountRows, categoryNames, data]);
}
