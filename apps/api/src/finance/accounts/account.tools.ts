import { Injectable } from "@nestjs/common";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import {
  type McpTools,
  requireAccess,
  toolResult,
} from "../../mcp/mcp-tools.ts";
import {
  account,
  accountWithBalance,
  createAccountInput,
  updateAccountInput,
} from "./account.contract.ts";
import { AccountService } from "./account.service.ts";

const accountId = z.object({ id: z.uuid() });

@Injectable()
export class AccountTools implements McpTools {
  constructor(private readonly accounts: AccountService) {}

  register(server: McpServer, userId: string): void {
    server.registerTool(
      "list_accounts",
      {
        description:
          "Lists the user's financial accounts with their balances. If a balance differs from the bank's, transactions are missing.",
        outputSchema: z.object({ accounts: z.array(accountWithBalance) }),
        annotations: { readOnlyHint: true },
        scopeChallenge: requireAccess("finance", "read"),
      },
      async () =>
        toolResult({ accounts: await this.accounts.listWithBalances(userId) }),
    );

    server.registerTool(
      "create_account",
      {
        description:
          "Creates a financial account: a bank account, card, cash, investment or loan.",
        inputSchema: createAccountInput,
        outputSchema: account,
        scopeChallenge: requireAccess("finance", "write"),
      },
      async (input) => toolResult(await this.accounts.create(userId, input)),
    );

    server.registerTool(
      "update_account",
      {
        description:
          "Renames an account, changes its type or budget status, or closes or reopens it.",
        inputSchema: updateAccountInput.extend(accountId.shape),
        outputSchema: account,
        annotations: { idempotentHint: true },
        scopeChallenge: requireAccess("finance", "write"),
      },
      async ({ id, ...input }) =>
        toolResult(await this.accounts.update(userId, id, input)),
    );

    server.registerTool(
      "delete_account",
      {
        description:
          "Deletes an account without transactions. Close one that has them instead.",
        inputSchema: accountId,
        outputSchema: accountId,
        annotations: { destructiveHint: true },
        scopeChallenge: requireAccess("finance", "write"),
      },
      async ({ id }) => {
        await this.accounts.remove(userId, id);
        return toolResult({ id });
      },
    );
  }
}
