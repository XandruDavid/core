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
      .describe("The transactions to change; or pass names instead"),
    names: z
      .array(z.string().trim().min(1))
      .min(1)
      .optional()
      .describe(
        "Changes every unreviewed transaction with these names, as get_transactions_to_review returns them. Reviewed ones stay as they are; change those by id.",
      ),
    exceptIds: z
      .array(z.uuid())
      .optional()
      .describe("With names: transactions to leave out"),
    expectedCount: z
      .int()
      .min(0)
      .optional()
      .describe(
        "How many transactions the change should match; nothing is saved if it doesn't. Required with names: add up the groups' counts, less exceptIds.",
      ),
    category: z
      .string()
      .trim()
      .min(1)
      .optional()
      .describe("The category's name, instead of its categoryId"),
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
