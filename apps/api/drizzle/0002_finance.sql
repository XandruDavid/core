CREATE SCHEMA "finance";
--> statement-breakpoint
CREATE TYPE "finance"."account_type" AS ENUM('checking', 'savings', 'credit_card', 'cash', 'investment', 'loan');--> statement-breakpoint
CREATE TABLE "finance"."account" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"type" "finance"."account_type" NOT NULL,
	"on_budget" boolean NOT NULL,
	"closed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "finance"."account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "account_user_id_idx" ON "finance"."account" USING btree ("user_id");