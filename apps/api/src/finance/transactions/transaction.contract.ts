import { z } from "zod";

// The transaction API's shapes, shared by the REST controller and the MCP tools.

const cents = z.int().describe("In cents; negative for money going out");
const payee = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .describe("Who the money went to or came from");
const towardAccountId = z
  .uuid()
  .describe(
    "The loan or asset account this payment is for, such as the loan an instalment pays off. It stays an ordinary transaction with its own category; the other account's balance follows from it, so don't add a second transaction there.",
  );
const notes = z.string().trim().max(1000);
const reviewed = z
  .boolean()
  .describe(
    "Whether the user has confirmed the transaction's details; imported ones start out unreviewed",
  );

// A part of a split transaction. It shares the transaction's account and date.
export const split = z.object({
  id: z.uuid(),
  amount: z.int(),
  payee: z.string().nullable(),
  categoryId: z.uuid().nullable(),
  towardAccountId: towardAccountId.nullable(),
  notes: z.string().nullable(),
});
export type Split = z.infer<typeof split>;

export const transaction = z.object({
  id: z.uuid(),
  accountId: z.uuid(),
  date: z.iso.date(),
  amount: cents,
  payee: z.string().nullable(),
  categoryId: z.uuid().nullable(),
  towardAccountId: towardAccountId.nullable(),
  notes: z.string().nullable(),
  reviewed,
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

export const splitInput = z.object({
  id: z.uuid().optional(),
  amount: cents,
  payee: payee.nullish(),
  categoryId: z.uuid().nullish(),
  towardAccountId: towardAccountId.nullish(),
  notes: notes.nullish(),
});
export type SplitInput = z.infer<typeof splitInput>;

export const createTransactionInput = z.object({
  // Clients may pick the id, so they can show a new transaction before the server answers.
  id: z.uuid().optional(),
  accountId: z.uuid(),
  date: z.iso.date(),
  amount: cents,
  payee: payee.nullish(),
  categoryId: z.uuid().nullish(),
  towardAccountId: towardAccountId.nullish(),
  notes: notes.nullish(),
  reviewed: reviewed.optional(),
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
  .omit({ id: true, accountId: true })
  .extend({
    splits: z
      .array(splitInput)
      .describe(
        "Replaces the parts of a split; their amounts must add up to the transaction's. An empty list removes the split.",
      ),
  })
  .partial();
export type UpdateTransactionInput = z.infer<typeof updateTransactionInput>;
