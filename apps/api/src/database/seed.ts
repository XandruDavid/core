// Resets a demo user with a few months of finance data, for playing around in local dev:
// `bun run db:seed`, then sign in as demo@example.com / password. Data goes through the services,
// so it follows the same rules as the API's.
import { eq } from "drizzle-orm";
import { auth } from "../auth/auth.ts";
import { user } from "../auth/auth.schema.ts";
import { env } from "../env.ts";
import { AccountService } from "../finance/accounts/account.service.ts";
import { CategoryService } from "../finance/categories/category.service.ts";
import { CategoryGroupService } from "../finance/categories/category-group.service.ts";
import { PayeeService } from "../finance/payees/payee.service.ts";
import { TransactionService } from "../finance/transactions/transaction.service.ts";
import { db } from "./database.ts";

if (!["localhost", "127.0.0.1"].includes(new URL(env.DATABASE_URL).hostname)) {
  throw new Error("The seed only runs against a local database");
}

const email = "demo@example.com";
const password = "password";

// Deleting the user deletes all their data.
await db.delete(user).where(eq(user.email, email));
const {
  user: { id: userId },
} = await auth.api.signUpEmail({ body: { email, password, name: "Demo" } });

const accounts = new AccountService();
const groups = new CategoryGroupService();
const categories = new CategoryService();
const payees = new PayeeService();
const transactions = new TransactionService();

const account = async (
  name: string,
  type: "checking" | "savings" | "cash" | "investment",
) => (await accounts.create(userId, { name, type })).id;
const n26 = await account("N26", "checking");
const savings = await account("N26 Savings", "savings");
const cash = await account("Cash", "cash");
const trading = await account("Trading 212", "investment");

// Category groups with their categories, by name.
const tree = {
  Income: ["Salary"],
  Housing: ["Rent", "Utilities"],
  Food: ["Groceries", "Eating out"],
  Transport: ["Public transport"],
  Subscriptions: ["Software", "Streaming"],
  Leisure: ["Going out", "Investing"],
};
const category: Record<string, string> = {};
for (const [groupName, names] of Object.entries(tree)) {
  const group = await groups.create(userId, {
    name: groupName,
    isIncome: groupName === "Income",
  });
  for (const name of names) {
    category[name] = (
      await categories.create(userId, { groupId: group.id, name })
    ).id;
  }
}

const payee: Record<string, string> = {};
for (const name of [
  "Acme GmbH",
  "Landlord",
  "Stadtwerke",
  "Rewe",
  "Lidl",
  "Vapiano",
  "MVG",
  "Apple",
  "Netflix",
  "Bar Centrale",
]) {
  payee[name] = (await payees.create(userId, { name })).id;
}

// Three months back from today, on fixed days of the month; days still ahead are skipped.
const today = new Date();
const day = (monthsAgo: number, dayOfMonth: number) =>
  new Date(
    Date.UTC(today.getFullYear(), today.getMonth() - monthsAgo, dayOfMonth),
  )
    .toISOString()
    .slice(0, 10);
const todayDate = day(0, today.getDate());

for (let m = 3; m >= 0; m--) {
  const add = async (
    dayOfMonth: number,
    amount: number,
    rest: {
      payee?: string;
      category?: string;
      accountId?: string;
      transferAccountId?: string;
      notes?: string;
    } = {},
  ) => {
    const date = day(m, dayOfMonth);
    if (date > todayDate) return;
    await transactions.create(userId, {
      accountId: rest.accountId ?? n26,
      date,
      amount,
      payeeId: rest.payee && payee[rest.payee],
      categoryId: rest.category && category[rest.category],
      transferAccountId: rest.transferAccountId,
      notes: rest.notes,
    });
  };

  await add(1, -135000, { payee: "Landlord", category: "Rent" });
  await add(1, -1099, { payee: "Apple", category: "Software" });
  await add(3, -1399, { payee: "Netflix", category: "Streaming" });
  await add(4, -5800, { payee: "MVG", category: "Public transport" });
  await add(15, -9500, { payee: "Stadtwerke", category: "Utilities" });
  await add(28, 420000, { payee: "Acme GmbH", category: "Salary" });
  await add(28, -50000, { transferAccountId: savings });
  await add(29, -30000, { transferAccountId: trading, category: "Investing" });
  await add(2, -10000, { transferAccountId: cash, notes: "ATM" });

  for (const [dayOfMonth, store, amount] of [
    [2, "Rewe", 4312 + m * 517],
    [9, "Lidl", 2876 + m * 233],
    [16, "Rewe", 5120 - m * 311],
    [23, "Lidl", 3349 + m * 127],
  ] as const) {
    await add(dayOfMonth, -amount, { payee: store, category: "Groceries" });
  }
  await add(12, -2450 - m * 180, { payee: "Vapiano", category: "Eating out" });
  await add(20, -3600, {
    accountId: cash,
    category: "Going out",
    notes: "Drinks",
  });
  // Left uncategorised, for review.
  await add(25, -4780 - m * 90, { payee: "Bar Centrale" });
}

// A split purchase: one receipt, two categories.
await transactions.create(userId, {
  accountId: n26,
  date: day(1, 18),
  amount: -8640,
  payeeId: payee["Rewe"],
  splits: [
    { amount: -6240, categoryId: category["Groceries"] },
    { amount: -2400, categoryId: category["Going out"], notes: "Party drinks" },
  ],
});

await db.$client.close();
console.log(`Seeded ${email} / ${password}`);
