import { Injectable } from "@nestjs/common";
import type { McpServer } from "@modelcontextprotocol/server";
import type { McpTools } from "../mcp/mcp-tools.ts";
import { AccountTools } from "./accounts/account.tools.ts";

// The finance domain's MCP tools, registered by McpService.
@Injectable()
export class FinanceTools implements McpTools {
  private readonly tools: McpTools[];

  constructor(accounts: AccountTools) {
    this.tools = [accounts];
  }

  register(server: McpServer, userId: string): void {
    for (const tools of this.tools) tools.register(server, userId);
  }
}
