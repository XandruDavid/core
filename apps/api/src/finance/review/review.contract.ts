import { z } from "zod";
import { foundTransaction } from "../transactions/transaction-search.contract.ts";

// The shapes an agent reviews imported transactions with.

export const reviewQuery = z.object({
  accountId: z
    .uuid()
    .optional()
    .describe(
      "Only this account's transactions. Counts then leave out other accounts, while update_transactions matches names in all of them.",
    ),
  names: z
    .array(z.string().trim().min(1))
    .min(1)
    .optional()
    .describe("Returns only these groups, with all their transactions"),
  limit: z.int().min(1).max(200).default(100).describe("Groups to return"),
  skipGroups: z
    .int()
    .min(0)
    .default(0)
    .describe(
      "Groups to pass over to get the next page. Reviewed groups drop off the list, so after saving count only the ones still open.",
    ),
});
export type ReviewQuery = z.input<typeof reviewQuery>;

// Transactions that share a payee and category.
export const decision = z.object({
  payee: z.string().nullable(),
  category: z.string().nullable(),
  split: z.boolean().describe("Whether they were split across categories"),
  count: z.int(),
  amountMin: z.int().describe("In cents, signed"),
  amountMax: z.int().describe("In cents, signed"),
  lastDate: z.iso.date(),
});
export type Decision = z.infer<typeof decision>;

export const reviewGroup = z.object({
  name: z
    .string()
    .nullable()
    .describe("The bank's name for the other party, or the payee without one"),
  count: z.int(),
  total: z.int().describe("The sum of their amounts, in cents"),
  amountMin: z.int().describe("In cents, signed"),
  amountMax: z.int().describe("In cents, signed"),
  firstDate: z.iso.date(),
  lastDate: z.iso.date(),
  references: z
    .array(z.string())
    .describe("Up to three different payment references from the bank"),
  handledBefore: z
    .array(decision)
    .describe(
      "How the user's reviewed transactions with this name were decided, most common first",
    ),
  suggested: z
    .array(decision)
    .describe(
      "Payees and categories already saved on some of these, which the user hasn't confirmed yet",
    ),
  transactions: z
    .array(foundTransaction)
    .optional()
    .describe("Only when asked for by name, or when they have no name"),
});
export type ReviewGroup = z.infer<typeof reviewGroup>;

export const reviewResult = z.object({
  unreviewed: z.int().describe("How many transactions need review in total"),
  groupCount: z
    .int()
    .describe("How many groups there are, including any not returned"),
  groups: z.array(reviewGroup),
});
export type ReviewResult = z.infer<typeof reviewResult>;
