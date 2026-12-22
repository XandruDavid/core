import { Injectable } from "@nestjs/common";
import type { McpServer } from "@modelcontextprotocol/server";
import type { McpTools } from "../mcp/mcp-tools.ts";
import { AccountTools } from "./accounts/account.tools.ts";
import { CategoryTools } from "./categories/category.tools.ts";
import { ImportTools } from "./imports/import.tools.ts";
import { ReviewTools } from "./review/review.tools.ts";
import { TransactionTools } from "./transactions/transaction.tools.ts";

// The finance domain's MCP tools, registered by McpService.
@Injectable()
export class FinanceTools implements McpTools {
  private readonly tools: McpTools[];

  constructor(
    accounts: AccountTools,
    categories: CategoryTools,
    transactions: TransactionTools,
    imports: ImportTools,
    review: ReviewTools,
  ) {
    this.tools = [accounts, categories, imports, review, transactions];
  }

  register(server: McpServer, userId: string): void {
    for (const tools of this.tools) tools.register(server, userId);
  }
}
