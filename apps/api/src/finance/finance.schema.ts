import { sql } from "drizzle-orm";
import {
  boolean,
  foreignKey,
  integer,
  pgSchema,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  index,
} from "drizzle-orm/pg-core";
import { user } from "../auth/auth.schema.ts";
import { accountTypes } from "./accounts/account.contract.ts";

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
  (table) => [index("account_user_id_idx").on(table.userId)],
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
    unique("category_user_id_name_key").on(table.userId, table.name),
  ],
);

export const payees = finance.table(
  "payee",
  {
    ...owned(),
    name: text("name").notNull(),
  },
  (table) => [unique("payee_user_id_name_key").on(table.userId, table.name)],
);
