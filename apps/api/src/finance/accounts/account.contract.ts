import { z } from "zod";

// The account API's shapes, shared by the REST controller and the MCP tools. Kept free of
// server imports so the web app can use them too.

export const accountTypes = [
  "checking",
  "savings",
  "credit_card",
  "cash",
  "investment",
  "loan",
] as const;

export const account = z.object({
  id: z.uuid(),
  name: z.string(),
  type: z.enum(accountTypes),
  onBudget: z.boolean(),
  closed: z.boolean(),
});
export type Account = z.infer<typeof account>;

export const accountWithBalance = account.extend({
  balance: z.int().describe("In cents: the sum of the account's transactions"),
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
      "Defaults to false for investment and loan accounts, true otherwise",
    ),
});
export type CreateAccountInput = z.infer<typeof createAccountInput>;

export const updateAccountInput = createAccountInput
  .omit({ id: true })
  .extend({ closed: z.boolean() })
  .partial();
export type UpdateAccountInput = z.infer<typeof updateAccountInput>;
