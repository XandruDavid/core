import { z } from "zod";

// The transaction API's shapes, shared by the REST controller and the MCP tools.

const cents = z.int().describe("In cents; negative for money going out");
const notes = z.string().trim().max(1000);

// A part of a split transaction. It shares the transaction's account and date.
export const split = z.object({
  id: z.uuid(),
  amount: z.int(),
  payeeId: z.uuid().nullable(),
  categoryId: z.uuid().nullable(),
  notes: z.string().nullable(),
});
export type Split = z.infer<typeof split>;

export const transaction = z.object({
  id: z.uuid(),
  accountId: z.uuid(),
  date: z.iso.date(),
  amount: z.int().describe("In cents; negative for money going out"),
  payeeId: z.uuid().nullable(),
  categoryId: z.uuid().nullable(),
  notes: z.string().nullable(),
  transferId: z
    .uuid()
    .nullable()
    .describe("For a transfer: the other side, in the other account"),
  transferAccountId: z
    .uuid()
    .nullable()
    .describe("For a transfer: the other account"),
  splits: z
    .array(split)
    .describe("For a split transaction: its parts, which carry the categories"),
  importedRow: z
    .record(z.string(), z.string())
    .nullable()
    .describe(
      "For an imported transaction: the source row exactly as in the file, keyed by its headers",
    ),
});
export type Transaction = z.infer<typeof transaction>;

const splitInput = z.object({
  id: z.uuid().optional(),
  amount: cents,
  payeeId: z.uuid().nullish(),
  categoryId: z.uuid().nullish(),
  notes: notes.nullish(),
});
export type SplitInput = z.infer<typeof splitInput>;

export const createTransactionInput = z.object({
  // Clients may pick the id, so they can show a new transaction before the server answers.
  id: z.uuid().optional(),
  accountId: z.uuid(),
  date: z.iso.date(),
  amount: cents,
  payeeId: z.uuid().nullish(),
  categoryId: z
    .uuid()
    .nullish()
    .describe("Only for transactions in on-budget accounts"),
  notes: notes.nullish(),
  transferAccountId: z
    .uuid()
    .optional()
    .describe(
      "Makes this a transfer to that account, which gets the opposite amount. A transfer has no payee or splits, and a category only when it leaves the budget (from an on-budget to an off-budget account).",
    ),
  splits: z
    .array(splitInput)
    .min(2)
    .optional()
    .describe(
      "Splits the transaction into parts that carry the categories; their amounts must add up to the transaction's",
    ),
});
export type CreateTransactionInput = z.infer<typeof createTransactionInput>;

export const updateTransactionInput = createTransactionInput
  .pick({
    date: true,
    amount: true,
    payeeId: true,
    categoryId: true,
    notes: true,
  })
  .extend({
    splits: z
      .array(splitInput)
      .describe(
        "Replaces the parts of a split; their amounts must add up to the transaction's. An empty list removes the split.",
      ),
  })
  .partial();
export type UpdateTransactionInput = z.infer<typeof updateTransactionInput>;

export const listTransactionsQuery = z.object({
  accountId: z.uuid().optional(),
  from: z.iso.date().optional().describe("First date to include"),
  to: z.iso.date().optional().describe("Last date to include"),
  limit: z.coerce.number().int().min(1).max(1000).optional(),
});
export type ListTransactionsQuery = z.infer<typeof listTransactionsQuery>;
