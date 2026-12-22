CREATE TABLE "finance"."rule" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"conditions" jsonb NOT NULL,
	"if_payee_id" uuid,
	"payee_id" uuid,
	"category_id" uuid,
	"transfer_account_id" uuid,
	"notes" text,
	"append_notes" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
ALTER TABLE "finance"."rule" ADD CONSTRAINT "rule_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance"."rule" ADD CONSTRAINT "rule_if_payee_fk" FOREIGN KEY ("user_id","if_payee_id") REFERENCES "finance"."payee"("user_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance"."rule" ADD CONSTRAINT "rule_payee_fk" FOREIGN KEY ("user_id","payee_id") REFERENCES "finance"."payee"("user_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance"."rule" ADD CONSTRAINT "rule_category_fk" FOREIGN KEY ("user_id","category_id") REFERENCES "finance"."category"("user_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance"."rule" ADD CONSTRAINT "rule_transfer_account_fk" FOREIGN KEY ("user_id","transfer_account_id") REFERENCES "finance"."account"("user_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "rule_user_id_idx" ON "finance"."rule" USING btree ("user_id");