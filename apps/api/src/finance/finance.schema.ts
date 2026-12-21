import { sql } from "drizzle-orm";
import {
  boolean,
  pgSchema,
  text,
  timestamp,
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
