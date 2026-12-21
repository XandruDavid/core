CREATE TABLE "finance"."transaction" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"account_id" uuid NOT NULL,
	"date" date NOT NULL,
	"amount" bigint NOT NULL,
	"payee_id" uuid,
	"category_id" uuid,
	"notes" text,
	"parent_id" uuid,
	"transfer_id" uuid,
	CONSTRAINT "transaction_user_id_id_key" UNIQUE("user_id","id")
);--> statement-breakpoint
ALTER TABLE "finance"."account" ADD CONSTRAINT "account_user_id_id_key" UNIQUE("user_id","id");--> statement-breakpoint
ALTER TABLE "finance"."category" ADD CONSTRAINT "category_user_id_id_key" UNIQUE("user_id","id");--> statement-breakpoint
ALTER TABLE "finance"."payee" ADD CONSTRAINT "payee_user_id_id_key" UNIQUE("user_id","id");--> statement-breakpoint
DROP INDEX "finance"."account_user_id_idx";--> statement-breakpoint
ALTER TABLE "finance"."transaction" ADD CONSTRAINT "transaction_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance"."transaction" ADD CONSTRAINT "transaction_account_fk" FOREIGN KEY ("user_id","account_id") REFERENCES "finance"."account"("user_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance"."transaction" ADD CONSTRAINT "transaction_payee_fk" FOREIGN KEY ("user_id","payee_id") REFERENCES "finance"."payee"("user_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance"."transaction" ADD CONSTRAINT "transaction_category_fk" FOREIGN KEY ("user_id","category_id") REFERENCES "finance"."category"("user_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance"."transaction" ADD CONSTRAINT "transaction_parent_fk" FOREIGN KEY ("user_id","parent_id") REFERENCES "finance"."transaction"("user_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance"."transaction" ADD CONSTRAINT "transaction_transfer_fk" FOREIGN KEY ("user_id","transfer_id") REFERENCES "finance"."transaction"("user_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "transaction_account_date_idx" ON "finance"."transaction" USING btree ("user_id","account_id","date");--> statement-breakpoint
CREATE INDEX "transaction_date_idx" ON "finance"."transaction" USING btree ("user_id","date");
