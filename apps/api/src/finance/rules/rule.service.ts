import { BadRequestException, Injectable } from "@nestjs/common";
import { and, asc, eq } from "drizzle-orm";
import { db } from "../../database/database.ts";
import { constraintErrors, found } from "../../database/errors.ts";
import { accounts, payees, rules } from "../finance.schema.ts";
import type { ImportedFields } from "../imports/import-format.ts";
import { readImportedRow } from "../imports/formats.ts";
import type { Transaction } from "../transactions/transaction.contract.ts";
import {
  type AccountRef,
  categoryAllowed,
  TransactionService,
} from "../transactions/transaction.service.ts";
import { evaluate, notesFor, type Outcome } from "./rule-engine.ts";
import type {
  ApplyRulesInput,
  ApplyRulesResult,
  CreateRuleInput,
  Rule,
  RuleActions,
  RuleConditions,
  RuleField,
  UpdateRuleInput,
} from "./rule.contract.ts";

const notFound = "Rule not found";
const errors = constraintErrors({
  rule_if_payee_fk: "Payee not found",
  rule_payee_fk: "Payee not found",
  rule_category_fk: "Category not found",
  rule_transfer_account_fk: "Account not found",
});

type Row = typeof rules.$inferSelect;
type Change = ApplyRulesResult["changes"][number];

// Every method takes the acting user's id first and only sees that user's rules.
//
// Rules set the payee, category, transfer and notes of imported rows that match their conditions.
// They run when rows are imported and when applied to past transactions on request, never on
// their own; see evaluate for how they combine.
@Injectable()
export class RuleService {
  constructor(private readonly transactions: TransactionService) {}

  async list(userId: string): Promise<Rule[]> {
    const rows = await db
      .select()
      .from(rules)
      .where(eq(rules.userId, userId))
      .orderBy(asc(rules.id));
    return rows.map(toRule);
  }

  async get(userId: string, id: string): Promise<Rule> {
    return toRule(await this.row(userId, id));
  }

  async create(userId: string, input: CreateRuleInput): Promise<Rule> {
    await this.check(userId, input.conditions, input.actions);
    const [row] = await db
      .insert(rules)
      .values({
        ...(input.id && { id: input.id }),
        userId,
        ...columns(input.conditions, input.actions),
      })
      .returning()
      .catch(errors);
    return toRule(found(row, notFound));
  }

  async update(
    userId: string,
    id: string,
    input: UpdateRuleInput,
  ): Promise<Rule> {
    const current = toRule(await this.row(userId, id));
    const conditions = input.conditions ?? current.conditions;
    const actions = input.actions ?? current.actions;
    await this.check(userId, conditions, actions);
    const [row] = await db
      .update(rules)
      .set(columns(conditions, actions))
      .where(and(eq(rules.userId, userId), eq(rules.id, id)))
      .returning()
      .catch(errors);
    return toRule(found(row, notFound));
  }

  async remove(userId: string, id: string): Promise<void> {
    const [row] = await db
      .delete(rules)
      .where(and(eq(rules.userId, userId), eq(rules.id, id)))
      .returning({ id: rules.id });
    found(row, notFound);
  }

  // Applies the rules to past imported transactions as if they were imported now. By default only
  // fields still as imported change (the payee named like the bank's name, no category, the
  // reference as notes, not a transfer), so edits made since stay; with override, every field the
  // rules set changes. Existing transfers keep their account, and splits their parts.
  async apply(
    userId: string,
    input: ApplyRulesInput,
  ): Promise<ApplyRulesResult> {
    if (input.ruleId) await this.row(userId, input.ruleId);
    const [all, list, payeeRows, accountRows] = await Promise.all([
      this.list(userId),
      this.transactions.list(userId, {
        ...(input.accountId && { accountId: input.accountId }),
        ...(input.from && { from: input.from }),
        ...(input.to && { to: input.to }),
      }),
      db
        .select({ id: payees.id, name: payees.name })
        .from(payees)
        .where(eq(payees.userId, userId)),
      db
        .select({ id: accounts.id, onBudget: accounts.onBudget })
        .from(accounts)
        .where(eq(accounts.userId, userId)),
    ]);
    const payeeNamed = new Map(payeeRows.map(({ id, name }) => [name, id]));
    const payeeName = new Map(payeeRows.map(({ id, name }) => [id, name]));
    const accountById = new Map(accountRows.map((row) => [row.id, row]));

    const result: ApplyRulesResult = { changes: [], conflicts: [] };
    for (const transaction of list) {
      if (!transaction.importedRow) continue;
      const fields = readImportedRow(transaction.importedRow);
      const outcome = evaluate(all, fields, (name) => payeeNamed.get(name));
      if (input.ruleId && !outcome.matched.includes(input.ruleId)) continue;
      for (const conflict of outcome.conflicts) {
        result.conflicts.push({ transactionId: transaction.id, ...conflict });
      }
      const asImported: Record<RuleField, boolean> = {
        payee:
          !transaction.payeeId ||
          payeeName.get(transaction.payeeId) === fields.name,
        category: !transaction.categoryId,
        transfer: !transaction.transferId,
        notes: transaction.notes === fields.reference,
      };
      const change = plan(
        transaction,
        fields,
        outcome,
        accountById,
        (field) => input.override === true || asImported[field],
      );
      if (Object.keys(change).length > 1) result.changes.push(change);
    }

    if (!input.dryRun) {
      for (const {
        transactionId,
        transferAccountId,
        ...set
      } of result.changes) {
        if (transferAccountId) {
          await this.transactions.makeTransfer(
            userId,
            transactionId,
            transferAccountId,
          );
        }
        if (Object.keys(set).length > 0) {
          await this.transactions.update(userId, transactionId, set);
        }
      }
    }
    return result;
  }

  private async row(userId: string, id: string): Promise<Row> {
    const [row] = await db
      .select()
      .from(rules)
      .where(and(eq(rules.userId, userId), eq(rules.id, id)));
    return found(row, notFound);
  }

  // What a single rule can't do, whatever row it matches.
  private async check(
    userId: string,
    conditions: RuleConditions,
    actions: RuleActions,
  ): Promise<void> {
    if (conditions.payeeId && actions.payeeId) {
      throw new BadRequestException(
        "A rule with a payee condition can't set the payee",
      );
    }
    if (actions.appendNotes && !actions.notes) {
      throw new BadRequestException("appendNotes needs notes");
    }
    if (!actions.transferAccountId) return;
    if (actions.payeeId) {
      throw new BadRequestException("A transfer has no payee");
    }
    const [to] = await db
      .select({ onBudget: accounts.onBudget })
      .from(accounts)
      .where(
        and(
          eq(accounts.userId, userId),
          eq(accounts.id, actions.transferAccountId),
        ),
      );
    if (found(to, "Account not found").onBudget && actions.categoryId) {
      throw new BadRequestException(
        "Only a transfer that leaves the budget, to an off-budget account, has a category",
      );
    }
  }
}

// What applying an outcome changes on a transaction, given which fields it may change.
function plan(
  transaction: Transaction,
  fields: ImportedFields,
  outcome: Outcome,
  accountById: Map<string, AccountRef>,
  may: (field: RuleField) => boolean,
): Change {
  const change: Change = { transactionId: transaction.id };
  const account = found(accountById.get(transaction.accountId), "No account");
  const isSplit = transaction.splits.length > 0;

  const target = outcome.transferAccountId
    ? accountById.get(outcome.transferAccountId)
    : undefined;
  // Becoming a transfer drops the payee and maybe the category, so those must be free to change.
  if (
    target &&
    target.id !== account.id &&
    !transaction.transferId &&
    !isSplit &&
    may("transfer") &&
    may("payee") &&
    may("category")
  ) {
    change.transferAccountId = target.id;
  }
  const transferTo = change.transferAccountId
    ? target
    : transaction.transferAccountId
      ? accountById.get(transaction.transferAccountId)
      : undefined;

  if (
    outcome.payeeId &&
    !transferTo &&
    outcome.payeeId !== transaction.payeeId &&
    may("payee")
  ) {
    change.payeeId = outcome.payeeId;
  }
  if (
    outcome.categoryId &&
    !isSplit &&
    categoryAllowed(account, transferTo) &&
    outcome.categoryId !== transaction.categoryId &&
    may("category")
  ) {
    change.categoryId = outcome.categoryId;
  }
  const notes = notesFor(outcome, fields.reference);
  if (
    outcome.notes &&
    notes !== null &&
    notes !== transaction.notes &&
    may("notes")
  ) {
    change.notes = notes;
  }
  return change;
}

function columns(conditions: RuleConditions, actions: RuleActions) {
  const { payeeId, ...rest } = conditions;
  return {
    conditions: rest,
    ifPayeeId: payeeId ?? null,
    payeeId: actions.payeeId ?? null,
    categoryId: actions.categoryId ?? null,
    transferAccountId: actions.transferAccountId ?? null,
    notes: actions.notes ?? null,
    appendNotes: actions.appendNotes ?? false,
  };
}

// Only the set conditions and actions, so a rule reads as what it does.
function toRule(row: Row): Rule {
  return {
    id: row.id,
    conditions: {
      ...row.conditions,
      ...(row.ifPayeeId && { payeeId: row.ifPayeeId }),
    },
    actions: {
      ...(row.payeeId && { payeeId: row.payeeId }),
      ...(row.categoryId && { categoryId: row.categoryId }),
      ...(row.transferAccountId && {
        transferAccountId: row.transferAccountId,
      }),
      ...(row.notes && { notes: row.notes }),
      ...(row.appendNotes && { appendNotes: true }),
    },
  };
}
