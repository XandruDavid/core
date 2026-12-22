import { Injectable } from "@nestjs/common";
import type { McpServer } from "@modelcontextprotocol/server";
import {
  type McpTools,
  requireAccess,
  toolResult,
} from "../../mcp/mcp-tools.ts";
import { CategoryService } from "../categories/category.service.ts";
import { TransactionService } from "../transactions/transaction.service.ts";
import { reviewQuery, reviewResult } from "./review.contract.ts";
import { reviewGroups } from "./review-groups.ts";

@Injectable()
export class ReviewTools implements McpTools {
  constructor(
    private readonly transactions: TransactionService,
    private readonly categories: CategoryService,
  ) {}

  register(server: McpServer, userId: string): void {
    server.registerTool(
      "get_transactions_to_review",
      {
        description: `Summarises the imported transactions the user hasn't reviewed yet, one group per name, biggest groups first. Each group shows how the user handled that name before. Pass names to see a group's transactions, such as when its amounts or references don't look alike.

Suggest a clean payee name and a category for each group, using the past decisions and what you know about the merchant. Point out what doesn't fit the past, such as an unusually large amount, instead of assuming the same category. A payment to or from another of the user's own accounts belongs in a transfer category. Once the user agrees, save it with update_transactions, passing the groups' names, their count as expectedCount, and reviewed: true.`,
        inputSchema: reviewQuery,
        outputSchema: reviewResult,
        annotations: { readOnlyHint: true },
        scopeChallenge: requireAccess("finance", "read"),
      },
      async (query) => {
        const [transactions, categories] = await Promise.all([
          this.transactions.findAll(userId),
          this.categories.list(userId),
        ]);
        return toolResult(reviewGroups(transactions, categories, query));
      },
    );
  }
}
