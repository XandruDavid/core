import { Injectable } from "@nestjs/common";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import {
  type McpTools,
  requireAccess,
  toolResult,
} from "../../mcp/mcp-tools.ts";
import {
  findTransactionsQuery,
  findTransactionsResult,
} from "./transaction-search.contract.ts";
import {
  createTransactionInput,
  splitInput,
  transaction,
  updateTransactionInput,
} from "./transaction.contract.ts";
import { TransactionService } from "./transaction.service.ts";

const ids = z.array(z.uuid()).min(1);

@Injectable()
export class TransactionTools implements McpTools {
  constructor(private readonly transactions: TransactionService) {}

  register(server: McpServer, userId: string): void {
    server.registerTool(
      "find_transactions",
      {
        description:
          "Finds the user's transactions, newest first: by text, account, dates, amount, category or whether they're reviewed. Amounts are in cents, negative for money going out.",
        inputSchema: findTransactionsQuery,
        outputSchema: findTransactionsResult,
        annotations: { readOnlyHint: true },
        scopeChallenge: requireAccess("finance", "read"),
      },
      async (query) => toolResult(await this.transactions.find(userId, query)),
    );

    server.registerTool(
      "update_transactions",
      {
        description:
          "Changes one or many transactions at once, all or none: each change sets the given fields on every transaction it lists. Set reviewed to true only for details the user has confirmed. To rename a payee, find its transactions and set the new name on all of them.",
        inputSchema: z.object({
          changes: z
            .array(
              updateTransactionInput.omit({ splits: true }).extend({ ids }),
            )
            .min(1),
        }),
        outputSchema: z.object({ updated: z.int() }),
        annotations: { idempotentHint: true },
        scopeChallenge: requireAccess("finance", "write"),
      },
      async ({ changes }) => {
        await this.transactions.updateMany(userId, changes);
        return toolResult({
          updated: new Set(changes.flatMap((change) => change.ids)).size,
        });
      },
    );

    server.registerTool(
      "split_transaction",
      {
        description:
          "Splits a transaction into parts with their own categories, such as groceries and clothes on one receipt. The parts' amounts must add up to the transaction's. Replaces any earlier parts; no parts makes it whole again.",
        inputSchema: z.object({ id: z.uuid(), parts: z.array(splitInput) }),
        outputSchema: transaction,
        annotations: { idempotentHint: true },
        scopeChallenge: requireAccess("finance", "write"),
      },
      async ({ id, parts }) =>
        toolResult(
          await this.transactions.update(userId, id, { splits: parts }),
        ),
    );

    server.registerTool(
      "add_transactions",
      {
        description:
          "Records transactions by hand, all or none, such as cash spending or an account's starting balance. Bank exports go through import_transactions instead. A transfer between two of the user's accounts is two transactions, one in each account with opposite amounts, both in the same transfer category; leave out the side a bank export will bring. Amounts are in cents, negative for money going out.",
        inputSchema: z.object({
          transactions: z.array(createTransactionInput).min(1),
        }),
        outputSchema: z.object({ ids }),
        scopeChallenge: requireAccess("finance", "write"),
      },
      async ({ transactions }) =>
        toolResult({
          ids: await this.transactions.createMany(userId, transactions),
        }),
    );

    server.registerTool(
      "delete_transactions",
      {
        description:
          "Deletes transactions, all or none. Importing a bank export again brings back the ones that came from it.",
        inputSchema: z.object({ ids }),
        outputSchema: z.object({ ids }),
        annotations: { destructiveHint: true },
        scopeChallenge: requireAccess("finance", "write"),
      },
      async (input) => {
        await this.transactions.remove(userId, input.ids);
        return toolResult({ ids: input.ids });
      },
    );
  }
}
