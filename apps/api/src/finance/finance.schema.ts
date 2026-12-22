import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  date,
  foreignKey,
  index,
  pgSchema,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "../auth/auth.schema.ts";
import { json } from "../database/json.ts";
import { accountTypes } from "./accounts/account.contract.ts";
import { categoryKinds } from "./categories/category-group.contract.ts";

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
    // Off-budget accounts (investments, loans) only count towards net worth.
    onBudget: boolean("on_budget").notNull(),
    closed: boolean("closed").notNull().default(false),
  },
  // The target of transactions' composite foreign key; it also serves lookups by user.
  (table) => [unique("account_user_id_id_key").on(table.userId, table.id)],
);

export const categoryKind = finance.enum("category_kind", categoryKinds);

export const categoryGroups = finance.table(
  "category_group",
  {
    ...owned(),
    name: text("name").notNull(),
    // What the group's categories hold: spending, income, or transfers between the user's own
    // accounts, which are neither. The amount's sign can't tell: a refund is positive spending.
    kind: categoryKind("kind").notNull().default("spending"),
  },
  (table) => [
    // The target of categories' composite foreign key.
    unique("category_group_user_id_id_key").on(table.userId, table.id),
    unique("category_group_user_id_name_key").on(table.userId, table.name),
  ],
);

export const categories = finance.table(
  "category",
  {
    ...owned(),
    groupId: uuid("group_id").notNull(),
    name: text("name").notNull(),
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

// The flat list everything else is computed from. An account's balance is the sum of its
// transactions. A transfer is one transaction per account, each with a transfer category; the two
// aren't linked.
export const transactions = finance.table(
  "transaction",
  {
    ...owned(),
    accountId: uuid("account_id").notNull(),
    date: date("date", { mode: "string" }).notNull(),
    // In cents; negative for money going out.
    amount: bigint("amount", { mode: "number" }).notNull(),
    // Who the money went to or came from, as the user wants to see it; an import starts with the
    // bank's name.
    payee: text("payee"),
    categoryId: uuid("category_id"),
    notes: text("notes"),
    // Whether the user has confirmed the payee, category and notes. Imported rows start out
    // unreviewed; what the user enters by hand is reviewed already.
    reviewed: boolean("reviewed").notNull().default(true),
    // Set on the parts of a split transaction: the transaction they split.
    parentId: uuid("parent_id"),
    // Set on imported transactions: the source row exactly as in the file, keyed by its headers,
    // never changed. json rather than jsonb keeps it as written, keys in the file's order.
    importedRow: json<Record<string, string>>("imported_row"),
    // Set on imported transactions: identifies the payment, so re-importing it adds nothing.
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
      name: "transaction_category_fk",
      columns: [table.userId, table.categoryId],
      foreignColumns: [categories.userId, categories.id],
    }),
    foreignKey({
      name: "transaction_parent_fk",
      columns: [table.userId, table.parentId],
      foreignColumns: [table.userId, table.id],
    }).onDelete("cascade"),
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
