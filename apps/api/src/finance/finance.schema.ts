import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  date,
  foreignKey,
  index,
  integer,
  json,
  jsonb,
  pgSchema,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "../auth/auth.schema.ts";
import { accountTypes } from "./accounts/account.contract.ts";
import type { RuleConditions } from "./rules/rule.contract.ts";

// The finance domain's tables live in their own Postgres schema. Every table belongs to a user,
// and services filter every query by it.
export const finance = pgSchema("finance");

// The columns every finance table starts with.
const owned = () => ({
  id: uuid("id")
    .primaryKey()
    .default(sql`uuidv7()`),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const accountType = finance.enum("account_type", accountTypes);

export const accounts = finance.table(
  "account",
  {
    ...owned(),
    name: text("name").notNull(),
    type: accountType("type").notNull(),
    // Off-budget accounts (investments, loans) count towards net worth but not the budget.
    onBudget: boolean("on_budget").notNull(),
    closed: boolean("closed").notNull().default(false),
  },
  // The target of transactions' composite foreign key; it also serves lookups by user.
  (table) => [unique("account_user_id_id_key").on(table.userId, table.id)],
);

export const categoryGroups = finance.table(
  "category_group",
  {
    ...owned(),
    name: text("name").notNull(),
    // The income group's categories hold income; every other group's hold spending.
    isIncome: boolean("is_income").notNull().default(false),
    position: integer("position").notNull().default(0),
  },
  (table) => [
    // The target of categories' composite foreign key.
    unique("category_group_user_id_id_key").on(table.userId, table.id),
    unique("category_group_user_id_name_key").on(table.userId, table.name),
    // At most one income group per user.
    uniqueIndex("category_group_income_key")
      .on(table.userId)
      .where(sql`${table.isIncome}`),
  ],
);

export const categories = finance.table(
  "category",
  {
    ...owned(),
    groupId: uuid("group_id").notNull(),
    name: text("name").notNull(),
    position: integer("position").notNull().default(0),
  },
  (table) => [
    // Includes user_id, so a category can only sit in a group of the same user.
    foreignKey({
      name: "category_group_fk",
      columns: [table.userId, table.groupId],
      foreignColumns: [categoryGroups.userId, categoryGroups.id],
    }),
    unique("category_user_id_id_key").on(table.userId, table.id),
    unique("category_user_id_name_key").on(table.userId, table.name),
  ],
);

export const payees = finance.table(
  "payee",
  {
    ...owned(),
    name: text("name").notNull(),
  },
  (table) => [
    unique("payee_user_id_id_key").on(table.userId, table.id),
    unique("payee_user_id_name_key").on(table.userId, table.name),
  ],
);

export const transactions = finance.table(
  "transaction",
  {
    ...owned(),
    accountId: uuid("account_id").notNull(),
    date: date("date", { mode: "string" }).notNull(),
    // In cents; negative for money going out.
    amount: bigint("amount", { mode: "number" }).notNull(),
    payeeId: uuid("payee_id"),
    categoryId: uuid("category_id"),
    notes: text("notes"),
    // Set on the parts of a split transaction: the transaction they split.
    parentId: uuid("parent_id"),
    // Set on both sides of a transfer: the other side, in the other account.
    transferId: uuid("transfer_id"),
    // Set on imported transactions: the source row exactly as in the file, keyed by its headers,
    // never changed. Re-reading it can redo the mapping and rules. json rather than jsonb keeps
    // it as written, keys in the file's order.
    importedRow: json("imported_row").$type<Record<string, string>>(),
    // Set on imported transactions: identifies the source row, so re-importing it adds nothing.
    importId: text("import_id"),
  },
  // Every reference includes user_id, so a transaction can only point at the same user's rows.
  (table) => [
    unique("transaction_user_id_id_key").on(table.userId, table.id),
    foreignKey({
      name: "transaction_account_fk",
      columns: [table.userId, table.accountId],
      foreignColumns: [accounts.userId, accounts.id],
    }),
    foreignKey({
      name: "transaction_payee_fk",
      columns: [table.userId, table.payeeId],
      foreignColumns: [payees.userId, payees.id],
    }),
    foreignKey({
      name: "transaction_category_fk",
      columns: [table.userId, table.categoryId],
      foreignColumns: [categories.userId, categories.id],
    }),
    foreignKey({
      name: "transaction_parent_fk",
      columns: [table.userId, table.parentId],
      foreignColumns: [table.userId, table.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "transaction_transfer_fk",
      columns: [table.userId, table.transferId],
      foreignColumns: [table.userId, table.id],
    }),
    index("transaction_account_date_idx").on(
      table.userId,
      table.accountId,
      table.date,
    ),
    index("transaction_date_idx").on(table.userId, table.date),
    unique("transaction_account_import_id_key").on(
      table.userId,
      table.accountId,
      table.importId,
    ),
  ],
);

// Sets fields on imported transactions that match its conditions; see RuleService. Deleting a
// payee, category or account a rule refers to deletes the rule.
export const rules = finance.table(
  "rule",
  {
    ...owned(),
    // The conditions on the imported row's fields; the payee one has its own column.
    conditions: jsonb("conditions")
      .$type<Omit<RuleConditions, "payeeId">>()
      .notNull(),
    // A condition: the payee the earlier rules set.
    ifPayeeId: uuid("if_payee_id"),
    // The actions.
    payeeId: uuid("payee_id"),
    categoryId: uuid("category_id"),
    transferAccountId: uuid("transfer_account_id"),
    notes: text("notes"),
    appendNotes: boolean("append_notes").notNull().default(false),
  },
  (table) => [
    index("rule_user_id_idx").on(table.userId),
    foreignKey({
      name: "rule_if_payee_fk",
      columns: [table.userId, table.ifPayeeId],
      foreignColumns: [payees.userId, payees.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "rule_payee_fk",
      columns: [table.userId, table.payeeId],
      foreignColumns: [payees.userId, payees.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "rule_category_fk",
      columns: [table.userId, table.categoryId],
      foreignColumns: [categories.userId, categories.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "rule_transfer_account_fk",
      columns: [table.userId, table.transferAccountId],
      foreignColumns: [accounts.userId, accounts.id],
    }).onDelete("cascade"),
  ],
);
