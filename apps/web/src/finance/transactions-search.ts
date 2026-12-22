// The transactions page's filters, kept in the URL so a filtered view can be linked to.
export interface TransactionsSearch {
  text?: string;
  account?: string;
  // A category's id, or `uncategorised`.
  category?: string;
  from?: string;
  to?: string;
  reviewed?: boolean;
}

export const uncategorised = "none";

export function validateTransactionsSearch(
  search: Record<string, unknown>,
): TransactionsSearch {
  const result: TransactionsSearch = {};
  for (const key of ["text", "account", "category", "from", "to"] as const) {
    const value = search[key];
    if (typeof value === "string" && value) result[key] = value;
    // The router reads a bare number in a hand-written URL as one.
    if (typeof value === "number") result[key] = String(value);
  }
  if (typeof search["reviewed"] === "boolean") {
    result.reviewed = search["reviewed"];
  }
  return result;
}
