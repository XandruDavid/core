import type { AccountHistory } from "../accounts/account-histories.ts";

// How much of each payment toward a loan or asset is still the user's, in cents by the id of the
// transaction or split part: all of it, less the interest and fees due by then. The rest of a loan
// payment is debt they no longer have.
export function keptPayments(
  histories: readonly AccountHistory[],
): ReadonlyMap<string, number> {
  const kept = new Map<string, number>();
  for (const { changes } of histories) {
    let due = 0;
    for (const change of changes) {
      if (change.cause === "interest") due -= change.amount;
      if (change.cause !== "payment") continue;
      const cost = Math.min(due, Math.max(0, change.amount));
      due -= cost;
      kept.set(change.transaction.id, change.amount - cost);
    }
  }
  return kept;
}
