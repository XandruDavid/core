import { BadRequestException, Injectable } from "@nestjs/common";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "../../database/database.ts";
import { found } from "../../database/errors.ts";
import { accounts, transactions } from "../finance.schema.ts";
import { parseCsv } from "./csv.ts";
import { formatFor } from "./formats.ts";
import type { ImportedFields } from "./import-format.ts";
import type {
  ImportResult,
  ImportTransactionsInput,
} from "./import.contract.ts";

// Imports a bank export into an account. Each row is kept exactly as in the file, keyed by its
// headers. The payee starts as the bank's name and the notes as the payment reference, for the
// user to review.
@Injectable()
export class ImportService {
  async import(
    userId: string,
    { accountId, file, dryRun }: ImportTransactionsInput,
  ): Promise<ImportResult> {
    const rows = readRows(file);
    const [[account], existing] = await Promise.all([
      db
        .select({ id: accounts.id })
        .from(accounts)
        .where(and(eq(accounts.userId, userId), eq(accounts.id, accountId))),
      db
        .select({ importId: transactions.importId })
        .from(transactions)
        .where(
          and(
            eq(transactions.userId, userId),
            eq(transactions.accountId, accountId),
            inArray(
              transactions.importId,
              rows.map((row) => row.importId),
            ),
          ),
        ),
    ]);
    found(account, "Account not found");
    const imported = new Set(existing.map(({ importId }) => importId));
    const fresh = rows.filter((row) => !imported.has(row.importId));
    if (dryRun || fresh.length === 0) {
      return { added: fresh.length, skipped: rows.length - fresh.length };
    }

    const added = await db
      .insert(transactions)
      .values(
        fresh.map((row) => ({
          userId,
          accountId,
          date: row.date,
          amount: row.amount,
          payee: row.name,
          notes: row.reference,
          reviewed: false,
          importedRow: row.importedRow,
          importId: row.importId,
        })),
      )
      // A concurrent import of the same rows can't add them twice.
      .onConflictDoNothing()
      .returning({ id: transactions.id });
    return { added: added.length, skipped: rows.length - added.length };
  }
}

// The file's rows, mapped by its format.
function readRows(file: string) {
  const [headers = [], ...lines] = parseCsv(file);
  const format = formatFor(headers);
  if (!format) {
    throw new BadRequestException(
      `Unsupported file; its headers are: ${headers.join(", ")}`,
    );
  }

  const occurrences = new Map<string, number>();
  return lines.map((cells, i) => {
    // Line numbers as in a text editor; the headers are line 1.
    const line = i + 2;
    if (cells.length !== headers.length) {
      throw new BadRequestException(
        `Line ${line} has ${cells.length} cells instead of ${headers.length}`,
      );
    }
    const importedRow = Object.fromEntries(
      headers.map((header, j) => [header, cells[j] ?? ""]),
    );
    try {
      const fields = format.read(importedRow);
      const hash = paymentHash(fields);
      const occurrence = (occurrences.get(hash) ?? 0) + 1;
      occurrences.set(hash, occurrence);
      return { ...fields, importedRow, importId: `${hash}-${occurrence}` };
    } catch (error) {
      throw new BadRequestException(
        `Line ${line}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  });
}

// Identifies a payment by what the bank says about it rather than by the raw row, which can
// change between exports: it includes the account's name and how amounts are written. Identical
// payments (the same coffee twice a day) share a hash; their occurrence in the file tells them
// apart.
const paymentHash = ({
  date,
  amount,
  name,
  iban,
  reference,
  type,
}: ImportedFields) =>
  new Bun.CryptoHasher("sha256")
    .update(JSON.stringify([date, amount, name, iban, reference, type]))
    .digest("hex");
