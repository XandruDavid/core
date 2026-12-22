import { z } from "zod";
import { foundTransaction } from "../transactions/transaction-search.contract.ts";

// The shapes an agent reviews imported transactions with.

export const reviewQuery = z.object({
  accountId: z.uuid().optional(),
  limit: z
    .int()
    .min(1)
    .max(500)
    .default(100)
    .describe(
      "About how many transactions to return; a group is never cut short",
    ),
  skipGroups: z
    .int()
    .min(0)
    .default(0)
    .describe("Groups to pass over, such as ones the user wants to leave open"),
});
export type ReviewQuery = z.input<typeof reviewQuery>;

export const pastDecision = z.object({
  payee: z.string().nullable(),
  categoryId: z.uuid().nullable(),
  split: z.boolean().describe("Whether they were split across categories"),
  count: z.int(),
  amountMin: z.int().describe("In cents, signed"),
  amountMax: z.int().describe("In cents, signed"),
  lastDate: z.iso.date(),
});
export type PastDecision = z.infer<typeof pastDecision>;

export const reviewGroup = z.object({
  name: z
    .string()
    .nullable()
    .describe("The bank's name for the other party, or the payee without one"),
  handledBefore: z
    .array(pastDecision)
    .describe(
      "How the user's reviewed transactions with this name were decided, most common first",
    ),
  transactions: z.array(foundTransaction),
});
export type ReviewGroup = z.infer<typeof reviewGroup>;

export const reviewResult = z.object({
  unreviewed: z.int().describe("How many transactions need review in total"),
  groups: z.array(reviewGroup),
});
export type ReviewResult = z.infer<typeof reviewResult>;
