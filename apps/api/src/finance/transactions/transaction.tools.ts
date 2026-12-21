import { Injectable } from "@nestjs/common";
import { type McpServer, requireScopes } from "@modelcontextprotocol/server";
import { z } from "zod";
import { type McpTools, toolResult } from "../../mcp/mcp-tools.ts";
import {
  createTransactionInput,
  listTransactionsQuery,
  transaction,
  updateTransactionInput,
} from "./transaction.contract.ts";
import { TransactionService } from "./transaction.service.ts";

const transactionId = z.object({ id: z.uuid() });

// Lists stay small enough for a model's context unless the caller asks for more.
const defaultLimit = 100;

@Injectable()
export class TransactionTools implements McpTools {
  constructor(private readonly transactions: TransactionService) {}

  register(server: McpServer, userId: string): void {
    server.registerTool(
      "list_transactions",
      {
        description: `Lists the user's transactions, newest first, optionally for one account and a date range. Returns ${defaultLimit} unless a limit is given. Amounts are in cents, negative for money going out.`,
        inputSchema: listTransactionsQuery,
        outputSchema: z.object({ transactions: z.array(transaction) }),
        annotations: { readOnlyHint: true },
        scopeChallenge: requireScopes("finance:read"),
      },
      async (query) =>
        toolResult({
          transactions: await this.transactions.list(userId, {
            ...query,
            limit: query.limit ?? defaultLimit,
          }),
        }),
    );

    server.registerTool(
      "create_transaction",
      {
        description:
          "Records a transaction in an account: a payment or income, a transfer between two accounts, or a payment split across categories. Amounts are in cents, negative for money going out.",
        inputSchema: createTransactionInput,
        outputSchema: transaction,
        scopeChallenge: requireScopes("finance:write"),
      },
      async (input) =>
        toolResult(await this.transactions.create(userId, input)),
    );

    server.registerTool(
      "update_transaction",
      {
        description:
          "Changes a transaction's date, amount, payee, category, notes or split parts. Changing one side of a transfer changes both.",
        inputSchema: updateTransactionInput.extend(transactionId.shape),
        outputSchema: transaction,
        annotations: { idempotentHint: true },
        scopeChallenge: requireScopes("finance:write"),
      },
      async ({ id, ...input }) =>
        toolResult(await this.transactions.update(userId, id, input)),
    );

    server.registerTool(
      "delete_transaction",
      {
        description:
          "Deletes a transaction. Deleting one side of a transfer deletes both; deleting a split deletes its parts.",
        inputSchema: transactionId,
        outputSchema: transactionId,
        annotations: { destructiveHint: true },
        scopeChallenge: requireScopes("finance:write"),
      },
      async ({ id }) => {
        await this.transactions.remove(userId, id);
        return toolResult({ id });
      },
    );
  }
}
