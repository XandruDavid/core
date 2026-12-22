CREATE TYPE "finance"."category_kind" AS ENUM('spending', 'income', 'transfer');--> statement-breakpoint
ALTER TABLE "finance"."category_group" ADD COLUMN "kind" "finance"."category_kind" DEFAULT 'spending' NOT NULL;--> statement-breakpoint
ALTER TABLE "finance"."transaction" ADD COLUMN "payee" text;--> statement-breakpoint
UPDATE "finance"."category_group" SET "kind" = 'income' WHERE "is_income";--> statement-breakpoint
UPDATE "finance"."transaction" SET "payee" = "payee"."name" FROM "finance"."payee" WHERE "payee"."id" = "transaction"."payee_id";
