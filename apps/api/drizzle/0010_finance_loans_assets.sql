ALTER TYPE "finance"."account_type" ADD VALUE 'asset' BEFORE 'loan';--> statement-breakpoint
CREATE TABLE "finance"."loan" (
	"account_id" uuid PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"amount" bigint NOT NULL,
	"months" integer NOT NULL,
	"monthly_payment" bigint NOT NULL,
	"first_payment" date NOT NULL
);
--> statement-breakpoint
CREATE TABLE "finance"."noted_balance" (
	"account_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"date" date NOT NULL,
	"balance" bigint NOT NULL,
	CONSTRAINT "noted_balance_pkey" PRIMARY KEY("account_id","date")
);
--> statement-breakpoint
ALTER TABLE "finance"."transaction" ADD COLUMN "toward_account_id" uuid;--> statement-breakpoint
ALTER TABLE "finance"."loan" ADD CONSTRAINT "loan_account_fk" FOREIGN KEY ("user_id","account_id") REFERENCES "finance"."account"("user_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance"."noted_balance" ADD CONSTRAINT "noted_balance_account_fk" FOREIGN KEY ("user_id","account_id") REFERENCES "finance"."account"("user_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance"."transaction" ADD CONSTRAINT "transaction_toward_account_fk" FOREIGN KEY ("user_id","toward_account_id") REFERENCES "finance"."account"("user_id","id") ON DELETE no action ON UPDATE no action;