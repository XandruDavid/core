// Resets a demo user with five years of finance history, for playing around in local dev:
// `bun run db:seed`, then sign in as demo@example.com / password. Data goes through the services,
// so it follows the same rules as the API's. Randomness is seeded, so every reset gives the same
// data (relative to today).
//
// The story: a checking account that starts near 4k; a net salary of 2.1k in the first year, 3.3k
// in the second and 4.3k after; rent around 23% of salary; everyday spending that grows with
// income, 1–10% of it unreviewed each month; a 6k furniture purchase a year ago, partly paid
// with a 5k loan repaid over 24 months; and 350 a month invested over the last 21 months.
import { eq } from "drizzle-orm";
import { auth } from "../auth/auth.ts";
import { user } from "../auth/auth.schema.ts";
import { env } from "../env.ts";
import { AccountService } from "../finance/accounts/account.service.ts";
import { CategoryService } from "../finance/categories/category.service.ts";
import type { CategoryGroup } from "../finance/categories/category-group.contract.ts";
import { CategoryGroupService } from "../finance/categories/category-group.service.ts";
import type { CreateTransactionInput } from "../finance/transactions/transaction.contract.ts";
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
const categories = new CategoryService(groups);
const transactions = new TransactionService();

// Mulberry32: small, fast and seedable.
let seed = 20211221;
function random() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const between = (min: number, max: number) => min + random() * (max - min);
const integer = (min: number, max: number) => Math.floor(between(min, max + 1));
function pick<T>(items: readonly T[]): T {
  const item = items[Math.floor(random() * items.length)];
  if (item === undefined) throw new Error("Nothing to pick from");
  return item;
}

const n26 = (await accounts.create(userId, { name: "N26", type: "checking" }))
  .id;
const trading = (
  await accounts.create(userId, { name: "Trading 212", type: "investment" })
).id;
const loan = (
  await accounts.create(userId, { name: "Consumer loan", type: "loan" })
).id;

const tree: Record<string, string[]> = {
  Income: ["Salary", "Other income"],
  Housing: ["Rent", "Utilities", "Internet & phone"],
  Food: ["Groceries", "Eating out"],
  Transport: ["Public transport", "Trains & buses"],
  Shopping: ["Clothing", "Household", "Electronics", "Furniture"],
  Health: ["Pharmacy", "Fitness"],
  Leisure: ["Going out", "Hobbies", "Streaming"],
  Transfers: ["Investing", "Loan"],
};
const kinds: Record<string, CategoryGroup["kind"]> = {
  Income: "income",
  Transfers: "transfer",
};
const category = new Map<string, string>();
for (const [name, children] of Object.entries(tree)) {
  const group = await groups.create(userId, {
    name,
    kind: kinds[name] ?? "spending",
  });
  for (const child of children) {
    const { id } = await categories.create(userId, {
      groupId: group.id,
      name: child,
    });
    category.set(child, id);
  }
}

// Everyday spending: each category's share of what's left after fixed costs and saving, how many
// payments a month, and where they go.
const spending = [
  {
    category: "Groceries",
    share: 0.3,
    count: [8, 12],
    payees: ["Rewe", "Lidl", "Aldi Süd", "Edeka"],
  },
  {
    category: "Eating out",
    share: 0.14,
    count: [3, 7],
    payees: [
      "Lieferando",
      "Vapiano",
      "Café Luitpold",
      "Sushi Bar Ume",
      "Burger King",
    ],
  },
  {
    category: "Going out",
    share: 0.11,
    count: [2, 5],
    payees: ["Bar Centrale", "Mathäser Kino", "Ticketmaster"],
  },
  {
    category: "Clothing",
    share: 0.09,
    count: [0, 2],
    payees: ["Zalando", "Uniqlo", "H&M"],
  },
  {
    category: "Household",
    share: 0.08,
    count: [1, 3],
    payees: ["dm", "IKEA", "Amazon"],
  },
  {
    category: "Pharmacy",
    share: 0.05,
    count: [0, 2],
    payees: ["Apotheke am Markt", "dm"],
  },
  {
    category: "Hobbies",
    share: 0.09,
    count: [0, 3],
    payees: ["Thalia", "Steam", "Decathlon"],
  },
  {
    category: "Electronics",
    share: 0.06,
    count: [0, 1],
    payees: ["MediaMarkt", "Amazon"],
  },
  {
    category: "Trains & buses",
    share: 0.08,
    count: [0, 2],
    payees: ["Deutsche Bahn", "FlixBus"],
  },
] as const;

// Each year of the story: net salary, employer, landlord and utilities, and the share of salary
// left unspent. Rent is about 23% of salary.
const years = [
  {
    salary: 210000,
    employer: "Acme GmbH",
    landlord: "Hausverwaltung Berger",
    utilities: 5500,
    saved: 0,
  },
  {
    salary: 330000,
    employer: "Brightwave GmbH",
    landlord: "Wohnbau Nord GmbH",
    utilities: 7500,
    saved: 0.08,
  },
  {
    salary: 430000,
    employer: "Brightwave GmbH",
    landlord: "Immobilien Krüger",
    utilities: 9000,
    saved: 0.12,
  },
];

const today = new Date();
const isoDate = (date: Date) => date.toISOString().slice(0, 10);
const todayDate = isoDate(today);
const months = 60;

const created: CreateTransactionInput[] = [];
for (let monthsAgo = months - 1; monthsAgo >= 0; monthsAgo--) {
  const index = months - 1 - monthsAgo;
  const year = years[Math.min(Math.floor(index / 12), years.length - 1)];
  if (!year) throw new Error("No year");
  const first = new Date(
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - monthsAgo, 1),
  );
  const daysInMonth = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
  ).getUTCDate();
  const day = (dayOfMonth: number) =>
    isoDate(
      new Date(
        Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), dayOfMonth),
      ),
    );

  type Row = Omit<CreateTransactionInput, "categoryId"> & {
    category?: string;
  };
  const rows: Row[] = [];
  const add = (dayOfMonth: number, amount: number, rest: Partial<Row> = {}) =>
    rows.push({ accountId: n26, date: day(dayOfMonth), amount, ...rest });
  // A transfer: one transaction in each account.
  const move = (
    dayOfMonth: number,
    amount: number,
    accountId: string,
    rest: Partial<Row>,
  ) => {
    add(dayOfMonth, -amount, rest);
    add(dayOfMonth, amount, { ...rest, accountId });
  };

  if (index === 0) {
    add(1, Math.round(between(3800, 4200)) * 100, {
      category: "Other income",
      notes: "Starting balance",
    });
  }
  const rent = Math.round((year.salary * 0.23) / 1000) * 1000;
  add(1, -rent, { payee: year.landlord, category: "Rent" });
  add(2, -4900, {
    payee: "MVG",
    category: "Public transport",
    notes: "Deutschlandticket",
  });
  add(5, -3995, { payee: "Telekom", category: "Internet & phone" });
  add(8, -1499, { payee: "O2", category: "Internet & phone" });
  add(12, -1399, { payee: "Netflix", category: "Streaming" });
  add(15, -year.utilities, {
    payee: "Stadtwerke München",
    category: "Utilities",
  });
  add(20, -1099, { payee: "Spotify", category: "Streaming" });
  add(27, year.salary, { payee: year.employer, category: "Salary" });
  const fixed = rent + 4900 + 3995 + 1499 + 1399 + year.utilities + 1099;

  // The furniture a year ago: 1k of our own money and a 5k loan, repaid in 24 monthly payments.
  if (monthsAgo === 12) {
    move(10, -500000, loan, { category: "Loan", notes: "Loan payout" });
    add(11, -600000, {
      payee: "XXXLutz",
      category: "Furniture",
      notes: "Sofa, bed and wardrobe",
    });
  }
  if (monthsAgo < 12) {
    move(1, 20833, loan, { category: "Loan", notes: "Loan repayment" });
  }
  if (monthsAgo < 21) {
    move(5, 35000, trading, {
      category: "Investing",
      notes: "ETF savings plan",
    });
  }

  // Everyday spending, with 1–10% of it left uncategorised and unreviewed.
  const budget = year.salary * (1 - year.saved) - fixed;
  const everyday: Row[] = [];
  for (const { category, share, count, payees } of spending) {
    const n = integer(count[0], count[1]);
    const weights = Array.from({ length: n }, () => between(0.5, 1.5));
    const total = budget * share * between(0.75, 1.25);
    const sum = weights.reduce((a, b) => a + b, 0);
    for (const weight of weights) {
      everyday.push({
        accountId: n26,
        date: day(integer(1, daysInMonth)),
        amount: -Math.round((total * weight) / sum),
        payee: pick(payees),
        category,
      });
    }
  }
  const uncategorised = Math.max(
    1,
    Math.round(everyday.length * between(0.01, 0.1)),
  );
  for (const row of everyday
    .toSorted(() => random() - 0.5)
    .slice(0, uncategorised)) {
    delete row.category;
  }
  rows.push(...everyday);

  for (const { category: name, ...row } of rows.toSorted((a, b) =>
    a.date.localeCompare(b.date),
  )) {
    if (row.date > todayDate) continue;
    created.push({
      ...row,
      categoryId: name && category.get(name),
      reviewed: name !== undefined,
    });
  }
}
await transactions.createMany(userId, created);

await db.$client.close();
console.log(
  `Seeded ${email} / ${password} with ${created.length} transactions`,
);
