import { BadRequestException, Injectable } from "@nestjs/common";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "../../database/database.ts";
import { found } from "../../database/errors.ts";
import { accounts, payees, transactions } from "../finance.schema.ts";
import { parseCsv } from "./csv.ts";
import type { ImportFormat } from "./import-format.ts";
import type {
  ImportResult,
  ImportTransactionsInput,
} from "./import.contract.ts";
import { n26 } from "./n26.ts";

// A file's format is the one whose headers its first line has.
const formats: ImportFormat[] = [n26];

// Imports a bank export into an account. Each row is kept exactly as in the file, keyed by its
// headers, and identified by a hash of it plus its occurrence in the file, so identical rows
// (the same coffee twice a day) all import and re-importing an overlapping export adds nothing.
@Injectable()
export class ImportService {
  async import(
    userId: string,
    input: ImportTransactionsInput,
  ): Promise<ImportResult> {
    await this.checkAccount(userId, input.accountId);
    const rows = readRows(input.file);

    const ids = new Set(rows.map((row) => row.importId));
    const existing = await db
      .select({ importId: transactions.importId })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.accountId, input.accountId),
          inArray(transactions.importId, [...ids]),
        ),
      );
    for (const { importId } of existing) if (importId) ids.delete(importId);
    const fresh = rows.filter((row) => ids.has(row.importId));
    if (input.dryRun || fresh.length === 0) {
      return { added: fresh.length, skipped: rows.length - fresh.length };
    }

    const added = await db.transaction(async (tx) => {
      const names = [
        ...new Set(fresh.flatMap(({ payee }) => (payee ? [payee] : []))),
      ];
      const payeeIds = new Map<string, string>();
      if (names.length > 0) {
        await tx
          .insert(payees)
          .values(names.map((name) => ({ userId, name })))
          .onConflictDoNothing();
        const rows = await tx
          .select({ id: payees.id, name: payees.name })
          .from(payees)
          .where(and(eq(payees.userId, userId), inArray(payees.name, names)));
        for (const { id, name } of rows) payeeIds.set(name, id);
      }
      // A concurrent import of the same rows can't add them twice.
      return tx
        .insert(transactions)
        .values(
          fresh.map((row) => ({
            userId,
            accountId: input.accountId,
            date: row.date,
            amount: row.amount,
            payeeId: row.payee ? payeeIds.get(row.payee) : null,
            notes: row.notes,
            importedRow: row.importedRow,
            importId: row.importId,
          })),
        )
        .onConflictDoNothing()
        .returning({ id: transactions.id });
    });
    return { added: added.length, skipped: rows.length - added.length };
  }

  private async checkAccount(userId: string, id: string): Promise<void> {
    const [row] = await db
      .select({ id: accounts.id })
      .from(accounts)
      .where(and(eq(accounts.userId, userId), eq(accounts.id, id)));
    found(row, "Account not found");
  }
}

// The file's rows, mapped by its format.
function readRows(file: string) {
  const [headers = [], ...lines] = parseCsv(file);
  const format = formats.find(
    (format) =>
      format.headers.length === headers.length &&
      format.headers.every((header, i) => header === headers[i]),
  );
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
    const hash = new Bun.CryptoHasher("sha256")
      .update(JSON.stringify(importedRow))
      .digest("hex");
    const occurrence = (occurrences.get(hash) ?? 0) + 1;
    occurrences.set(hash, occurrence);
    try {
      return {
        ...format.map(importedRow),
        importedRow,
        importId: `${hash}-${occurrence}`,
      };
    } catch (error) {
      throw new BadRequestException(
        `Line ${line}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  });
}
