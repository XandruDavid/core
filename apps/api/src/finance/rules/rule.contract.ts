import { z } from "zod";

// The rule API's shapes, shared by the REST controller and the MCP tools.

const textCondition = z.object({
  op: z.enum(["is", "contains"]),
  value: z.string().min(1).max(200),
});
export type TextCondition = z.infer<typeof textCondition>;

// All set conditions must hold; text compares case-insensitively.
export const ruleConditions = z
  .object({
    name: textCondition.describe("The bank's name for the other party"),
    iban: textCondition.describe("The other party's IBAN"),
    reference: textCondition.describe("The payment reference"),
    type: textCondition.describe(
      "The bank's kind of transaction, such as N26's Presentment (card payment), Direct Debit or Credit Transfer",
    ),
    payeeId: z
      .uuid()
      .describe(
        "The payee, after rules without a payee condition set it (or the one named like the bank's name)",
      ),
    amountMin: z.int().describe("Lowest amount in cents, signed"),
    amountMax: z.int().describe("Highest amount in cents, signed"),
  })
  .partial()
  .refine((conditions) => Object.keys(conditions).length > 0, {
    error: "A rule needs at least one condition",
  })
  .refine(
    ({ amountMin, amountMax }) =>
      amountMin === undefined ||
      amountMax === undefined ||
      amountMin <= amountMax,
    { error: "amountMin is above amountMax" },
  );
export type RuleConditions = z.infer<typeof ruleConditions>;

export const ruleActions = z
  .object({
    payeeId: z.uuid(),
    categoryId: z.uuid(),
    transferAccountId: z
      .uuid()
      .describe(
        "Makes the transaction a transfer to this account; a transfer has no payee",
      ),
    notes: z.string().trim().min(1).max(1000),
    appendNotes: z
      .boolean()
      .describe(
        "Appends the notes to the payment reference instead of replacing it",
      ),
  })
  .partial()
  .refine(
    ({ payeeId, categoryId, transferAccountId, notes }) =>
      Boolean(payeeId ?? categoryId ?? transferAccountId ?? notes),
    { error: "A rule needs at least one action" },
  );
export type RuleActions = z.infer<typeof ruleActions>;

// The transaction fields rules set.
export const ruleFields = ["payee", "category", "transfer", "notes"] as const;
export type RuleField = (typeof ruleFields)[number];

export const rule = z.object({
  id: z.uuid(),
  conditions: ruleConditions,
  actions: ruleActions,
});
export type Rule = z.infer<typeof rule>;

export const createRuleInput = z.object({
  id: z.uuid().optional(),
  conditions: ruleConditions,
  actions: ruleActions,
});
export type CreateRuleInput = z.infer<typeof createRuleInput>;

export const updateRuleInput = z
  .object({
    conditions: ruleConditions.describe("Replaces all conditions"),
    actions: ruleActions.describe("Replaces all actions"),
  })
  .partial();
export type UpdateRuleInput = z.infer<typeof updateRuleInput>;

export const applyRulesInput = z.object({
  ruleId: z
    .uuid()
    .optional()
    .describe("Only transactions this rule matches; all rules still apply"),
  accountId: z.uuid().optional(),
  from: z.iso.date().optional().describe("First date to include"),
  to: z.iso.date().optional().describe("Last date to include"),
  override: z
    .boolean()
    .optional()
    .describe(
      "Also changes fields set since the import; by default only fields still as imported change",
    ),
  dryRun: z
    .boolean()
    .optional()
    .describe("Reports what would change without changing anything"),
});
export type ApplyRulesInput = z.infer<typeof applyRulesInput>;

const conflict = z.object({
  field: z.enum(ruleFields),
  ruleIds: z.array(z.uuid()),
});

export const applyRulesResult = z.object({
  changes: z.array(
    z.object({
      transactionId: z.uuid(),
      payeeId: z.uuid().optional(),
      categoryId: z.uuid().optional(),
      transferAccountId: z.uuid().optional(),
      notes: z.string().optional(),
    }),
  ),
  conflicts: z
    .array(conflict.extend({ transactionId: z.uuid() }))
    .describe(
      "Matching rules disagree on these fields, so they were left unchanged",
    ),
});
export type ApplyRulesResult = z.infer<typeof applyRulesResult>;

export const importConflict = conflict.extend({
  line: z.int(),
  transactionId: z.uuid().nullable(),
});
