import type { FoundTransaction } from "./transaction-search.contract.ts";

// Who a transaction is with: the bank's name for them, or the payee without one.
export const partyOf = ({ bank, payee }: FoundTransaction): string | null =>
  bank?.name ?? payee;

// Equal for the same party. Ignores case and spacing, which banks aren't consistent about.
export const partyKey = (name: string | null): string =>
  (name ?? "").trim().replace(/\s+/g, " ").toLowerCase();
