import { BadRequestException, NotFoundException } from "@nestjs/common";
import { eq, sql } from "drizzle-orm";
import { useTestUsers } from "../../../test/test-users.ts";
import { AccountService } from "../accounts/account.service.ts";
import { db } from "../../database/database.ts";
import { transactions as rows } from "../finance.schema.ts";
import { TransactionService } from "../transactions/transaction.service.ts";
import { parseCsv } from "./csv.ts";
import { cents } from "../bank-formats/bank-format.ts";
import { ImportService } from "./import.service.ts";
import { n26 } from "../bank-formats/n26.ts";

const accounts = new AccountService();
const transactions = new TransactionService();
const imports = new ImportService(accounts);
const [alice, bob] = useTestUsers();

let n = 0;
const account = async (userId = alice) =>
  (await accounts.create(userId, { name: `N26 ${++n}`, type: "checking" })).id;

const listed = async (accountId: string) =>
  (await transactions.list(alice)).filter((t) => t.accountId === accountId);

// Made-up rows in N26's format, with its quirks: some headers unquoted, mixed decimals, double
// spaces, a foreign-currency card payment, and the same payment twice on one day.
const header = `"Booking Date","Value Date","Partner Name","Partner Iban",Type,"Payment Reference","Account Name","Amount (EUR)","Original Amount","Original Currency","Exchange Rate"`;
const rent = `2026-11-01,2026-11-01,"Jane Doe",DE00123456780000000000,"Debit Transfer","Rent ""November""","Main Account",-1350.00,,,`;
const coffee = `2026-11-03,2026-11-02,"CAFE  CENTRAL",,Presentment,,"Main Account",-4.1,4.1,EUR,1`;
const abroad = `2026-11-05,2026-11-04,"Pho Hanoi",,Presentment,,"Main Account",-7,200000,VND,0.000035`;
const csv = (...rows: string[]) => [header, ...rows].join("\n") + "\n";

describe("ImportService", () => {
  it("imports N26 rows, keeping each row exactly as in the file", async () => {
    const accountId = await account();

    expect(
      await imports.import(alice, {
        accountId,
        file: csv(rent, coffee, coffee, abroad),
      }),
    ).toEqual({ added: 4, skipped: 0 });

    const imported = await listed(accountId);
    expect(
      // Bank data is a starting point, for the user to review.
      imported.every(({ reviewed }) => !reviewed),
    ).toBe(true);
    expect(
      imported.map(({ date, amount, payee, notes }) => ({
        date,
        amount,
        payee,
        notes,
      })),
    ).toEqual([
      { date: "2026-11-04", amount: -700, payee: "Pho Hanoi", notes: null },
      { date: "2026-11-02", amount: -410, payee: "CAFE  CENTRAL", notes: null },
      { date: "2026-11-02", amount: -410, payee: "CAFE  CENTRAL", notes: null },
      {
        date: "2026-11-01",
        amount: -135000,
        payee: "Jane Doe",
        notes: 'Rent "November"',
      },
    ]);
    const importedRow = imported.at(-1)?.importedRow ?? {};
    // In the file's order, too.
    expect(Object.keys(importedRow)).toEqual(n26.headers);
    expect(importedRow).toEqual({
      "Booking Date": "2026-11-01",
      "Value Date": "2026-11-01",
      "Partner Name": "Jane Doe",
      "Partner Iban": "DE00123456780000000000",
      Type: "Debit Transfer",
      "Payment Reference": 'Rent "November"',
      "Account Name": "Main Account",
      "Amount (EUR)": "-1350.00",
      "Original Amount": "",
      "Original Currency": "",
      "Exchange Rate": "",
    });
  });

  it("stores the row as a JSON object that Postgres can query", async () => {
    const accountId = await account();
    await imports.import(alice, { accountId, file: csv(rent) });

    const [stored] = await db
      .select({ name: sql`${rows.importedRow}->>'Partner Name'` })
      .from(rows)
      .where(eq(rows.accountId, accountId));
    expect(stored).toEqual({ name: "Jane Doe" });
  });

  it("skips rows imported before, so overlapping exports add nothing twice", async () => {
    const accountId = await account();
    await imports.import(alice, { accountId, file: csv(rent, coffee) });

    expect(
      await imports.import(alice, {
        accountId,
        file: csv(rent, coffee, coffee, abroad),
      }),
    ).toEqual({ added: 2, skipped: 2 });
    expect(await listed(accountId)).toHaveLength(4);
  });

  it("shows and searches what the bank wrote, even after a rename", async () => {
    const accountId = await account();
    await imports.import(alice, { accountId, file: csv(rent, abroad) });
    const find = (search: string) =>
      transactions.find(alice, { accountId, search });

    const { transactions: found } = await find("jane doe");
    expect(found).toMatchObject([
      {
        bank: {
          name: "Jane Doe",
          iban: "DE00123456780000000000",
          reference: 'Rent "November"',
          type: "Debit Transfer",
        },
      },
    ]);
    expect(found[0]).not.toHaveProperty("importedRow");
    await transactions.update(alice, found[0]?.id ?? "", {
      payee: "Landlord",
      notes: null,
    });
    expect((await find("jane doe")).total).toBe(1);
    expect((await find("VND")).total).toBe(1);
    // Every row has these headers, so they don't count as text in it.
    expect((await find("Partner")).total).toBe(0);
  });

  it("recognises a payment after the bank changes how it writes the row", async () => {
    const accountId = await account();
    await imports.import(alice, { accountId, file: csv(rent, coffee) });

    expect(
      await imports.import(alice, {
        accountId,
        file: csv(rent, coffee)
          .replaceAll("Main Account", "Everyday")
          .replace("-4.1,", "-4.10,"),
      }),
    ).toEqual({ added: 0, skipped: 2 });
  });

  it("changes nothing on a dry run", async () => {
    const accountId = await account();
    await imports.import(alice, { accountId, file: csv(rent) });

    expect(
      await imports.import(alice, {
        accountId,
        file: csv(rent, abroad),
        dryRun: true,
      }),
    ).toEqual({ added: 1, skipped: 1 });
    expect(await listed(accountId)).toHaveLength(1);
  });

  it("refuses unknown formats and rows it can't read, importing nothing", async () => {
    const accountId = await account();

    await expect(
      imports.import(alice, {
        accountId,
        file: "Date,Amount\n2026-11-01,-1\n",
      }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      imports.import(alice, {
        accountId,
        file: csv(rent, coffee.replace("-4.1", "-4,10")),
      }),
    ).rejects.toThrow(/Line 3/);
    expect(await listed(accountId)).toHaveLength(0);
  });

  it("can't import into another user's account", async () => {
    const accountId = await account(bob);

    await expect(
      imports.import(alice, { accountId, file: csv(rent) }),
    ).rejects.toThrow(NotFoundException);
  });
});

describe("parseCsv", () => {
  it("keeps cells exactly, removing only the CSV syntax", () => {
    expect(parseCsv('a,"b ""c""",\r\n"d,\ne",  f  ')).toEqual([
      ["a", 'b "c"', ""],
      ["d,\ne", "  f  "],
    ]);
  });
});

describe("cents", () => {
  it("reads amounts without floating point errors", () => {
    expect(["-10.99", "-4.1", "1350", "0.07", "-1350.00"].map(cents)).toEqual([
      -1099, -410, 135000, 7, -135000,
    ]);
    expect(() => cents("1,50")).toThrow();
  });
});
