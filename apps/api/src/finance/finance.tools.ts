import { Injectable } from "@nestjs/common";
import type { McpServer } from "@modelcontextprotocol/server";
import type { McpTools } from "../mcp/mcp-tools.ts";
import { AccountTools } from "./accounts/account.tools.ts";
import { CategoryTools } from "./categories/category.tools.ts";
import { CategoryGroupTools } from "./categories/category-group.tools.ts";
import { ImportTools } from "./imports/import.tools.ts";
import { PayeeTools } from "./payees/payee.tools.ts";
import { RuleTools } from "./rules/rule.tools.ts";
import { TransactionTools } from "./transactions/transaction.tools.ts";

// The finance domain's MCP tools, registered by McpService.
@Injectable()
export class FinanceTools implements McpTools {
  private readonly tools: McpTools[];

  constructor(
    accounts: AccountTools,
    groups: CategoryGroupTools,
    categories: CategoryTools,
    payees: PayeeTools,
    transactions: TransactionTools,
    rules: RuleTools,
    imports: ImportTools,
  ) {
    this.tools = [
      accounts,
      groups,
      categories,
      payees,
      transactions,
      rules,
      imports,
    ];
  }

  register(server: McpServer, userId: string): void {
    for (const tools of this.tools) tools.register(server, userId);
  }
}
