ALTER TABLE "finance"."transaction" DROP CONSTRAINT "transaction_payee_fk";
--> statement-breakpoint
ALTER TABLE "finance"."payee" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "finance"."rule" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "finance"."payee" CASCADE;--> statement-breakpoint
DROP TABLE "finance"."rule" CASCADE;--> statement-breakpoint
ALTER TABLE "finance"."transaction" DROP CONSTRAINT "transaction_transfer_fk";
--> statement-breakpoint
DROP INDEX "finance"."category_group_income_key";--> statement-breakpoint
ALTER TABLE "finance"."category" DROP COLUMN "position";--> statement-breakpoint
ALTER TABLE "finance"."category_group" DROP COLUMN "is_income";--> statement-breakpoint
ALTER TABLE "finance"."category_group" DROP COLUMN "position";--> statement-breakpoint
ALTER TABLE "finance"."transaction" DROP COLUMN "payee_id";--> statement-breakpoint
ALTER TABLE "finance"."transaction" DROP COLUMN "transfer_id";