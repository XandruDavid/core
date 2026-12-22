import type { Category } from "../categories/category.contract.ts";
import { partyKey, partyOf } from "../transactions/party.ts";
import type { FoundTransaction } from "../transactions/transaction-search.contract.ts";
import type {
  Decision,
  ReviewGroup,
  ReviewQuery,
  ReviewResult,
} from "./review.contract.ts";

const keyOf = (transaction: FoundTransaction) => partyKey(partyOf(transaction));

// The unreviewed transactions summarised by who they're with, biggest groups first, each with how
// reviewed ones with the same name were decided.
export function reviewGroups(
  transactions: readonly FoundTransaction[],
  categories: readonly Category[],
  { accountId, names, limit = 100, skipGroups = 0 }: ReviewQuery,
): ReviewResult {
  const categoryNames = new Map(categories.map(({ id, name }) => [id, name]));
  const unreviewed = transactions.filter(
    (transaction) =>
      !transaction.reviewed &&
      (!accountId || transaction.accountId === accountId),
  );
  const past = Map.groupBy(
    transactions.filter(({ reviewed }) => reviewed),
    keyOf,
  );
  const wanted = names && new Set(names.map(partyKey));
  const groups = [...Map.groupBy(unreviewed, keyOf)]
    .filter(([key]) => !wanted || wanted.has(key))
    .sort(
      ([a, one], [b, two]) => two.length - one.length || a.localeCompare(b),
    );

  return {
    unreviewed: unreviewed.length,
    groupCount: groups.length,
    groups: groups
      .slice(skipGroups, skipGroups + limit)
      .map(([key, members]): ReviewGroup => {
        const [first] = members;
        const { lastDate, ...amounts } = summary(members);
        return {
          name: first ? partyOf(first) : null,
          count: members.length,
          total: members.reduce((sum, { amount }) => sum + amount, 0),
          ...amounts,
          firstDate: members.reduce(
            (earliest, { date }) => (date < earliest ? date : earliest),
            lastDate,
          ),
          lastDate,
          references: references(members),
          // Without a name there's nothing in common to learn from.
          handledBefore: key
            ? decisions(past.get(key) ?? [], categoryNames)
            : [],
          suggested: decisions(
            members.filter(
              ({ categoryId, splits }) => categoryId || splits.length > 0,
            ),
            categoryNames,
          ),
          // Ones without a name can't be asked for by it.
          ...((wanted || !key) && { transactions: members }),
        };
      }),
  };
}

function summary(transactions: readonly FoundTransaction[]) {
  const amounts = transactions.map(({ amount }) => amount);
  return {
    amountMin: Math.min(...amounts),
    amountMax: Math.max(...amounts),
    lastDate: transactions.reduce(
      (last, { date }) => (date > last ? date : last),
      "",
    ),
  };
}

const references = (transactions: readonly FoundTransaction[]): string[] =>
  [...new Set(transactions.flatMap(({ bank }) => bank?.reference ?? []))].slice(
    0,
    3,
  );

function decisions(
  transactions: readonly FoundTransaction[],
  categoryNames: ReadonlyMap<string, string>,
): Decision[] {
  const alike = Map.groupBy(
    transactions,
    ({ payee, categoryId, splits }) =>
      `${categoryId ?? ""}|${splits.length > 0}|${payee ?? ""}`,
  );
  return [...alike.values()]
    .flatMap((members) => {
      const [first] = members;
      if (!first) return [];
      return {
        payee: first.payee,
        category: categoryNames.get(first.categoryId ?? "") ?? null,
        split: first.splits.length > 0,
        count: members.length,
        ...summary(members),
      };
    })
    .sort((a, b) => b.count - a.count);
}
