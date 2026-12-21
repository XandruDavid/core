import { Injectable } from "@nestjs/common";
import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import { eq } from "drizzle-orm";
import { user } from "../auth/auth.schema.ts";
import { db } from "../database/database.ts";
import { FinanceTools } from "../finance/finance.tools.ts";
import type { McpTools } from "./mcp-tools.ts";

// Serves MCP requests. A Nest provider, so it can take each domain's tools through its constructor.
@Injectable()
export class McpService {
  private readonly tools: McpTools[];

  constructor(finance: FinanceTools) {
    this.tools = [finance];
  }

  // The default `legacy: "stateless"` also serves 2025-era clients, which Claude still is.
  readonly handler = createMcpHandler(({ authInfo }) => {
    const userId = authInfo?.extra?.["userId"];
    if (typeof userId !== "string")
      throw new Error("MCP request without a user");
    return this.createServer(userId);
  });

  // One server instance per request, built for the user the access token belongs to.
  private createServer(userId: string): McpServer {
    const server = new McpServer({ name: "core", version: "0.0.1" });

    server.registerTool(
      "hello",
      {
        description:
          "Greets the signed-in user. Useful to check the connection works.",
      },
      async () => {
        const [row] = await db
          .select({ name: user.name })
          .from(user)
          .where(eq(user.id, userId));
        return {
          content: [
            { type: "text", text: `Hello, ${row?.name ?? "stranger"}!` },
          ],
        };
      },
    );

    for (const tools of this.tools) tools.register(server, userId);

    return server;
  }
}
