import { z } from "zod";
import { updateTransactionInput } from "./transaction.contract.ts";

// The shapes an agent changes many transactions with, without writing out every id.

export const transactionChange = updateTransactionInput
  .omit({ splits: true })
  .extend({
    ids: z
      .array(z.uuid())
      .min(1)
      .optional()
      .describe(
        "The transactions to change, reviewed or not. Give each change either ids or names.",
      ),
    names: z
      .array(z.string().trim().min(1))
      .min(1)
      .optional()
      .describe(
        "Changes every unreviewed transaction with these bank names, in all accounts. Take the names from get_transactions_to_review, and list all that get the same payee and category together.",
      ),
    exceptIds: z
      .array(z.uuid())
      .optional()
      .describe(
        "With names: transactions to leave out, such as ones to change differently by ids",
      ),
    expectedCount: z
      .int()
      .min(0)
      .optional()
      .describe(
        "Required with names, unless it's a dryRun: the sum of the groups' counts, less exceptIds. If the change matches another number, nothing is saved.",
      ),
    categoryId: z
      .uuid()
      .nullish()
      .describe("Instead of category; null removes the category"),
    category: z
      .string()
      .trim()
      .min(1)
      .optional()
      .describe(
        "The category's name exactly as in list_categories; create a missing one with add_categories first",
      ),
  });
export type TransactionChange = z.infer<typeof transactionChange>;

export const bulkUpdateInput = z.object({
  changes: z.array(transactionChange).min(1),
  dryRun: z
    .boolean()
    .optional()
    .describe("Reports what each change matches without saving anything"),
});
export type BulkUpdateInput = z.infer<typeof bulkUpdateInput>;

export const bulkUpdateResult = z.object({
  updated: z
    .int()
    .describe("Transactions changed, or that would be with dryRun"),
  changes: z
    .array(
      z.object({
        count: z.int(),
        total: z.int().describe("The sum of their amounts, in cents"),
      }),
    )
    .describe("What each change matched, in the order given"),
});
export type BulkUpdateResult = z.infer<typeof bulkUpdateResult>;
