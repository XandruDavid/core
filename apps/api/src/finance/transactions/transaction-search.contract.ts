import { z } from "zod";
import { transaction } from "./transaction.contract.ts";

// What an agent searches transactions by, and the shape it reads them in: the bank's data without
// the raw row, which would fill its context.

export const findTransactionsQuery = z.object({
  search: z
    .string()
    .trim()
    .min(1)
    .optional()
    .describe(
      "Text in the payee, the notes or anything the bank wrote, in any case",
    ),
  accountId: z.uuid().optional(),
  from: z.iso.date().optional().describe("First date to include"),
  to: z.iso.date().optional().describe("Last date to include"),
  amountMin: z.int().optional().describe("Lowest amount in cents, signed"),
  amountMax: z.int().optional().describe("Highest amount in cents, signed"),
  categoryId: z
    .uuid()
    .nullable()
    .optional()
    .describe("null finds uncategorised transactions"),
  reviewed: z.boolean().optional(),
  limit: z.int().min(1).max(500).default(100),
  offset: z.int().min(0).default(0),
});
export type FindTransactionsQuery = z.input<typeof findTransactionsQuery>;

export const bankDetails = z.object({
  name: z.string().nullable(),
  iban: z.string().nullable(),
  reference: z.string().nullable(),
  type: z.string().nullable().describe("The bank's kind of transaction"),
});

export const foundTransaction = transaction.omit({ importedRow: true }).extend({
  bank: bankDetails
    .nullable()
    .describe("For an imported transaction: what the bank says about it"),
});
export type FoundTransaction = z.infer<typeof foundTransaction>;

export const findTransactionsResult = z.object({
  total: z.int().describe("How many match, including any not returned"),
  transactions: z.array(foundTransaction),
});
