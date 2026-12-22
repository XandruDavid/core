import type { FoundTransaction } from "../transactions/transaction-search.contract.ts";
import type {
  PastDecision,
  ReviewGroup,
  ReviewQuery,
  ReviewResult,
} from "./review.contract.ts";

const nameOf = ({ bank, payee }: FoundTransaction) => bank?.name ?? payee;

// Ignores case and spacing, which banks aren't consistent about.
const keyOf = (transaction: FoundTransaction) =>
  (nameOf(transaction) ?? "").trim().replace(/\s+/g, " ").toLowerCase();

// The unreviewed transactions grouped by who they're with, biggest groups first, each with how
// reviewed ones with the same name were decided.
export function reviewGroups(
  transactions: readonly FoundTransaction[],
  { accountId, limit = 100, skipGroups = 0 }: ReviewQuery,
): ReviewResult {
  const unreviewed = transactions.filter(
    (transaction) =>
      !transaction.reviewed &&
      (!accountId || transaction.accountId === accountId),
  );
  const past = Map.groupBy(
    transactions.filter(({ reviewed }) => reviewed),
    keyOf,
  );

  const groups: ReviewGroup[] = [];
  let count = 0;
  const bySize = [...Map.groupBy(unreviewed, keyOf)].sort(
    ([a, one], [b, two]) => two.length - one.length || a.localeCompare(b),
  );
  for (const [key, members] of bySize.slice(skipGroups)) {
    if (count > 0 && count + members.length > limit) break;
    count += members.length;
    const [first] = members;
    groups.push({
      name: first ? nameOf(first) : null,
      // Without a name there's nothing in common to learn from.
      handledBefore: key ? decisions(past.get(key) ?? []) : [],
      transactions: members,
    });
  }
  return { unreviewed: unreviewed.length, groups };
}

function decisions(transactions: readonly FoundTransaction[]): PastDecision[] {
  const alike = Map.groupBy(
    transactions,
    ({ payee, categoryId, splits }) =>
      `${categoryId ?? ""}|${splits.length > 0}|${payee ?? ""}`,
  );
  return [...alike.values()]
    .flatMap((members) => {
      const [first] = members;
      if (!first) return [];
      const amounts = members.map(({ amount }) => amount);
      return {
        payee: first.payee,
        categoryId: first.categoryId,
        split: first.splits.length > 0,
        count: members.length,
        amountMin: Math.min(...amounts),
        amountMax: Math.max(...amounts),
        lastDate: members.reduce(
          (last, { date }) => (date > last ? date : last),
          first.date,
        ),
      };
    })
    .sort((a, b) => b.count - a.count);
}
