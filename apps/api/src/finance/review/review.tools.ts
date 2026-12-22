import { Injectable } from "@nestjs/common";
import type { McpServer } from "@modelcontextprotocol/server";
import {
  type McpTools,
  requireAccess,
  toolResult,
} from "../../mcp/mcp-tools.ts";
import { TransactionService } from "../transactions/transaction.service.ts";
import { reviewQuery, reviewResult } from "./review.contract.ts";
import { reviewGroups } from "./review-groups.ts";

@Injectable()
export class ReviewTools implements McpTools {
  constructor(private readonly transactions: TransactionService) {}

  register(server: McpServer, userId: string): void {
    server.registerTool(
      "get_transactions_to_review",
      {
        description: `Returns imported transactions the user hasn't reviewed yet, grouped by who they're with, biggest groups first. Each group shows how the user handled that name before.

Suggest a clean payee name and a category for them, using the past decisions and what you know about the merchant. Point out what doesn't fit the past, such as an unusually large amount, instead of assuming the same category. A payment to or from another of the user's own accounts belongs in a transfer category. Once the user agrees, save it with update_transactions and reviewed: true, then call this again for the next ones.`,
        inputSchema: reviewQuery,
        outputSchema: reviewResult,
        annotations: { readOnlyHint: true },
        scopeChallenge: requireAccess("finance", "read"),
      },
      async (query) =>
        toolResult(
          reviewGroups(await this.transactions.findAll(userId), query),
        ),
    );
  }
}
