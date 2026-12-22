ALTER TABLE "finance"."transaction" ADD COLUMN "imported_row" jsonb;--> statement-breakpoint
ALTER TABLE "finance"."transaction" ADD COLUMN "import_id" text;--> statement-breakpoint
ALTER TABLE "finance"."transaction" ADD CONSTRAINT "transaction_account_import_id_key" UNIQUE("user_id","account_id","import_id");