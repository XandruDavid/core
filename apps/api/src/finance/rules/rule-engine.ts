import type { ImportedFields } from "../imports/import-format.ts";
import type { Rule, RuleField, TextCondition } from "./rule.contract.ts";

// What the matching rules set on an imported row. Rules have no order: a field that matching
// rules set to different values is a conflict and stays unset, as if no rule set it.
export interface Outcome {
  payeeId?: string;
  categoryId?: string;
  transferAccountId?: string;
  notes?: { value: string; append: boolean };
  // The ids of the rules that matched.
  matched: string[];
  conflicts: { field: RuleField; ruleIds: string[] }[];
}

// Runs in two stages, so a rule can match on the payee another rule set: first the rules without
// a payee condition, which may set the payee, then the rules with one, which may not. The payee
// they see is the one the first stage set, else the one `payeeNamed` finds by the bank's name.
export function evaluate(
  rules: readonly Rule[],
  fields: ImportedFields,
  payeeNamed: (name: string) => string | undefined,
): Outcome {
  const first = rules.filter(
    (rule) => !rule.conditions.payeeId && matches(rule, fields),
  );
  const outcome: Outcome = { matched: [], conflicts: [] };
  const payee = resolve(
    outcome,
    "payee",
    first,
    (rule) => rule.actions.payeeId,
  );
  const payeeId = payee ?? (fields.name ? payeeNamed(fields.name) : undefined);
  const second = rules.filter(
    (rule) =>
      rule.conditions.payeeId &&
      rule.conditions.payeeId === payeeId &&
      matches(rule, fields),
  );
  const all = [...first, ...second];

  outcome.matched = all.map((rule) => rule.id);
  if (payee) outcome.payeeId = payee;
  const categoryId = resolve(
    outcome,
    "category",
    all,
    (rule) => rule.actions.categoryId,
  );
  if (categoryId) outcome.categoryId = categoryId;
  const transferAccountId = resolve(
    outcome,
    "transfer",
    all,
    (rule) => rule.actions.transferAccountId,
  );
  if (transferAccountId) outcome.transferAccountId = transferAccountId;
  const notes = resolve(
    outcome,
    "notes",
    all,
    ({ actions }) =>
      actions.notes === undefined
        ? undefined
        : { value: actions.notes, append: actions.appendNotes ?? false },
    ({ value, append }) => `${append}:${value}`,
  );
  if (notes) outcome.notes = notes;
  return outcome;
}

// The notes a transaction gets: the rule's notes, or the payment reference, or both.
export function notesFor(
  outcome: Outcome,
  reference: string | null,
): string | null {
  if (!outcome.notes) return reference;
  const { value, append } = outcome.notes;
  return append && reference ? `${reference} ${value}` : value;
}

// The value the rules that set a field agree on, or a conflict when they don't. Values are the
// same when their keys are.
function resolve<T>(
  outcome: Outcome,
  field: RuleField,
  rules: readonly Rule[],
  valueOf: (rule: Rule) => T | undefined,
  keyOf: (value: T) => string = String,
): T | undefined {
  const values = rules.flatMap((rule) => {
    const value = valueOf(rule);
    return value === undefined ? [] : [{ id: rule.id, value }];
  });
  if (new Set(values.map(({ value }) => keyOf(value))).size > 1) {
    outcome.conflicts.push({ field, ruleIds: values.map(({ id }) => id) });
    return undefined;
  }
  return values[0]?.value;
}

// Whether the row meets all of the rule's conditions but the payee one.
function matches({ conditions }: Rule, fields: ImportedFields): boolean {
  return (
    text(conditions.name, fields.name) &&
    text(conditions.iban, fields.iban) &&
    text(conditions.reference, fields.reference) &&
    text(conditions.type, fields.type) &&
    (conditions.amountMin === undefined ||
      fields.amount >= conditions.amountMin) &&
    (conditions.amountMax === undefined ||
      fields.amount <= conditions.amountMax)
  );
}

function text(
  condition: TextCondition | undefined,
  value: string | null,
): boolean {
  if (!condition) return true;
  if (value === null) return false;
  const [have, want] = [value.toLowerCase(), condition.value.toLowerCase()];
  return condition.op === "is" ? have === want : have.includes(want);
}
