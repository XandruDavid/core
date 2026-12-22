ALTER TABLE "finance"."transaction" ADD COLUMN "reviewed" boolean DEFAULT true NOT NULL;--> statement-breakpoint
UPDATE "finance"."transaction" SET "reviewed" = false WHERE "imported_row" IS NOT NULL;
