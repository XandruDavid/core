import { z } from "zod";

// The account API's shapes, shared by the REST controller and the MCP tools. Kept free of
// server imports so the web app can use them too.

export const accountTypes = [
  "checking",
  "savings",
  "credit_card",
  "cash",
  "investment",
  "asset",
  "loan",
] as const;

const cents = z.int().positive();

// With these a loan's debt can be worked out from its payments. The rate isn't needed: what is paid
// back beyond the amount received is interest and fees.
export const loan = z
  .object({
    amount: cents.describe("In cents: what the user received"),
    months: z.int().min(1).max(600).describe("How many monthly payments"),
    monthlyPayment: cents.describe("In cents, interest and fees included"),
    firstPayment: z.iso.date(),
  })
  .refine((terms) => terms.months * terms.monthlyPayment >= terms.amount, {
    message: "The payments add up to less than the loan's amount",
  });
export type Loan = z.infer<typeof loan>;

export const notedBalance = z.object({
  date: z.iso.date(),
  balance: z
    .int()
    .describe("In cents at the end of that day; a loan's debt is negative"),
});
export type NotedBalance = z.infer<typeof notedBalance>;

export const noteBalanceInput = notedBalance.pick({ balance: true });
export type NoteBalanceInput = z.infer<typeof noteBalanceInput>;

export const account = z.object({
  id: z.uuid(),
  name: z.string(),
  type: z.enum(accountTypes),
  onBudget: z.boolean(),
  closed: z.boolean(),
  loan: loan.nullable().describe("A loan account's terms, if known"),
  notedBalances: z
    .array(notedBalance)
    .describe(
      "Values or debts noted for an investment, asset or loan, oldest first",
    ),
});
export type Account = z.infer<typeof account>;

export const accountWithBalance = account.extend({
  balance: z
    .int()
    .describe(
      "In cents. The sum of the account's transactions, payments toward it, a loan's interest and corrections to its noted balances",
    ),
});
export type AccountWithBalance = z.infer<typeof accountWithBalance>;

export const createAccountInput = z.object({
  // Clients may pick the id, so they can show a new account before the server answers.
  id: z.uuid().optional(),
  name: z.string().trim().min(1).max(100),
  type: z.enum(accountTypes),
  onBudget: z
    .boolean()
    .optional()
    .describe(
      "Defaults to false for investment, asset and loan accounts, true otherwise",
    ),
  loan: loan.nullish().describe("Only for loan accounts; null removes it"),
});
export type CreateAccountInput = z.infer<typeof createAccountInput>;

export const updateAccountInput = createAccountInput
  .omit({ id: true })
  .extend({ closed: z.boolean() })
  .partial();
export type UpdateAccountInput = z.infer<typeof updateAccountInput>;
