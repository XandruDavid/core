import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import { eq } from "drizzle-orm";
import { user } from "../auth/auth.schema.js";
import { db } from "../database/database.js";

// One server instance per request, built for the user the access token belongs to.
// The default `legacy: "stateless"` also serves 2025-era clients, which Claude still is.
export const mcpHandler = createMcpHandler(({ authInfo }) => {
  const userId = authInfo?.extra?.["userId"];
  if (typeof userId !== "string") throw new Error("MCP request without a user");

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
        content: [{ type: "text", text: `Hello, ${row?.name ?? "stranger"}!` }],
      };
    },
  );

  return server;
});
