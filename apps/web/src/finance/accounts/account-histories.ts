import { useLiveQuery } from "@tanstack/react-db";
import {
  type AccountChange,
  accountChanges,
} from "api/finance/accounts/account-changes.shared";
import type { Account } from "api/finance/accounts/account.contract";
import type { Transaction } from "api/finance/transactions/transaction.contract";
import { useMemo } from "react";
import { transactions } from "../transactions/transactions.collection.ts";
import { accounts } from "./accounts.collection.ts";

// An account with every step of its balance, oldest first.
export interface AccountHistory {
  account: Account;
  changes: AccountChange<Transaction>[];
  // In cents.
  balance: number;
}

export const today = () => new Date().toISOString().slice(0, 10);

// Every account by name.
export function useAccountHistories(): AccountHistory[] {
  const { data: accountRows } = useLiveQuery((q) =>
    q.from({ account: accounts }).orderBy(({ account }) => account.name),
  );
  const { data: rows } = useLiveQuery((q) =>
    q
      .from({ transaction: transactions })
      .orderBy(({ transaction }) => transaction.date)
      .orderBy(({ transaction }) => transaction.id),
  );

  return useMemo(() => {
    const own = Map.groupBy(rows, ({ accountId }) => accountId);
    const toward = Map.groupBy(
      rows.flatMap(paymentParts),
      ({ towardAccountId }) => towardAccountId,
    );
    return accountRows.map((account) => {
      const changes = accountChanges(
        account,
        own.get(account.id) ?? [],
        toward.get(account.id) ?? [],
        today(),
      );
      const balance = changes.reduce((sum, { amount }) => sum + amount, 0);
      return { account, changes, balance };
    });
  }, [accountRows, rows]);
}

// A split's parts, as transactions of their own, since each can be for another account.
function paymentParts(transaction: Transaction): Transaction[] {
  const { splits } = transaction;
  if (splits.length === 0) return [transaction];
  return splits.map((part) => ({
    ...transaction,
    ...part,
    payee: part.payee ?? transaction.payee,
    splits: [],
  }));
}
