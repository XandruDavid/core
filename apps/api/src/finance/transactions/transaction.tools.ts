import { Injectable } from "@nestjs/common";
import { type McpServer, requireScopes } from "@modelcontextprotocol/server";
import { z } from "zod";
import { type McpTools, toolResult } from "../../mcp/mcp-tools.ts";
import {
  createTransactionInput,
  transaction,
  updateTransactionInput,
} from "./transaction.contract.ts";
import { TransactionService } from "./transaction.service.ts";

const transactionId = z.object({ id: z.uuid() });

@Injectable()
export class TransactionTools implements McpTools {
  constructor(private readonly transactions: TransactionService) {}

  register(server: McpServer, userId: string): void {
    server.registerTool(
      "list_transactions",
      {
        description:
          "Lists the user's transactions, newest first. Amounts are in cents, negative for money going out.",
        outputSchema: z.object({ transactions: z.array(transaction) }),
        annotations: { readOnlyHint: true },
        scopeChallenge: requireScopes("finance:read"),
      },
      async () =>
        toolResult({ transactions: await this.transactions.list(userId) }),
    );

    server.registerTool(
      "create_transaction",
      {
        description:
          "Records a transaction in an account: a payment or income, or a payment split across categories. A transfer is one transaction in each account, both with a transfer category. Amounts are in cents, negative for money going out.",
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
          "Changes a transaction's date, amount, payee, category, notes or split parts.",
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
        description: "Deletes a transaction, with its parts if it's split.",
        inputSchema: transactionId,
        outputSchema: transactionId,
        annotations: { destructiveHint: true },
        scopeChallenge: requireScopes("finance:write"),
      },
      async ({ id }) => {
        await this.transactions.remove(userId, [id]);
        return toolResult({ id });
      },
    );
  }
}
