import { BadRequestException, Injectable } from "@nestjs/common";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "../../database/database.ts";
import { found } from "../../database/errors.ts";
import { accounts, payees, transactions } from "../finance.schema.ts";
import { evaluate, notesFor } from "../rules/rule-engine.ts";
import { RuleService } from "../rules/rule.service.ts";
import {
  addCounterparts,
  categoryAllowed,
} from "../transactions/transaction.service.ts";
import { parseCsv } from "./csv.ts";
import { formatFor } from "./formats.ts";
import type {
  ImportResult,
  ImportTransactionsInput,
} from "./import.contract.ts";

// Imports a bank export into an account. Each row is kept exactly as in the file, keyed by its
// headers, and identified by a hash of it plus its occurrence in the file, so identical rows
// (the same coffee twice a day) all import and re-importing an overlapping export adds nothing.
//
// The rules then set each new row's payee, category, transfer and notes. Without a rule, the
// payee is the one named exactly like the bank's name (created if needed) and the notes are the
// payment reference.
@Injectable()
export class ImportService {
  constructor(private readonly rules: RuleService) {}

  async import(
    userId: string,
    input: ImportTransactionsInput,
  ): Promise<ImportResult> {
    const rows = readRows(input.file);
    const [ruleList, accountRows, payeeRows, existing] = await Promise.all([
      this.rules.list(userId),
      db
        .select({ id: accounts.id, onBudget: accounts.onBudget })
        .from(accounts)
        .where(eq(accounts.userId, userId)),
      db
        .select({ id: payees.id, name: payees.name })
        .from(payees)
        .where(eq(payees.userId, userId)),
      db
        .select({ importId: transactions.importId })
        .from(transactions)
        .where(
          and(
            eq(transactions.userId, userId),
            eq(transactions.accountId, input.accountId),
            inArray(
              transactions.importId,
              rows.map((row) => row.importId),
            ),
          ),
        ),
    ]);
    const accountById = new Map(accountRows.map((row) => [row.id, row]));
    const account = found(
      accountById.get(input.accountId),
      "Account not found",
    );
    const payeeNamed = new Map(payeeRows.map(({ id, name }) => [name, id]));
    const imported = new Set(existing.map(({ importId }) => importId));

    const conflicts: ImportResult["conflicts"] = [];
    const fresh = rows
      .filter((row) => !imported.has(row.importId))
      .map((row) => {
        const id = Bun.randomUUIDv7();
        const outcome = evaluate(ruleList, row, (name) => payeeNamed.get(name));
        for (const conflict of outcome.conflicts) {
          conflicts.push({
            line: row.line,
            transactionId: input.dryRun ? null : id,
            ...conflict,
          });
        }
        const transferTo =
          outcome.transferAccountId === account.id
            ? undefined
            : accountById.get(outcome.transferAccountId ?? "");
        return {
          ...row,
          id,
          transferTo,
          payeeId: transferTo ? null : (outcome.payeeId ?? null),
          // The payee to find or create by the bank's name, when no rule set one.
          payeeName: transferTo || outcome.payeeId ? null : row.name,
          categoryId:
            outcome.categoryId && categoryAllowed(account, transferTo)
              ? outcome.categoryId
              : null,
          notes: notesFor(outcome, row.reference),
        };
      });
    const skipped = rows.length - fresh.length;
    if (input.dryRun || fresh.length === 0) {
      return { added: fresh.length, skipped, conflicts };
    }

    const added = await db.transaction(async (tx) => {
      const names = [
        ...new Set(fresh.flatMap(({ payeeName }) => payeeName ?? [])),
      ].filter((name) => !payeeNamed.has(name));
      const created =
        names.length === 0
          ? []
          : await tx
              .insert(payees)
              .values(names.map((name) => ({ userId, name })))
              .onConflictDoNothing()
              .returning({ id: payees.id, name: payees.name });
      for (const { id, name } of created) payeeNamed.set(name, id);

      // A concurrent import of the same rows can't add them twice.
      const inserted = await tx
        .insert(transactions)
        .values(
          fresh.map((row) => ({
            id: row.id,
            userId,
            accountId: account.id,
            date: row.date,
            amount: row.amount,
            payeeId:
              row.payeeId ??
              (row.payeeName ? payeeNamed.get(row.payeeName) : null),
            categoryId: row.categoryId,
            notes: row.notes,
            importedRow: row.importedRow,
            importId: row.importId,
          })),
        )
        .onConflictDoNothing()
        .returning({ id: transactions.id });
      const ids = new Set(inserted.map(({ id }) => id));
      await addCounterparts(
        tx,
        userId,
        fresh.flatMap((row) =>
          row.transferTo && ids.has(row.id)
            ? [{ ...row, otherAccountId: row.transferTo.id }]
            : [],
        ),
      );
      return ids.size;
    });
    return { added, skipped: rows.length - added, conflicts };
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
    const hash = new Bun.CryptoHasher("sha256")
      .update(JSON.stringify(importedRow))
      .digest("hex");
    const occurrence = (occurrences.get(hash) ?? 0) + 1;
    occurrences.set(hash, occurrence);
    try {
      return {
        ...format.read(importedRow),
        line,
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
