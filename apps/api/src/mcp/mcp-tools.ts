import type { McpServer } from "@modelcontextprotocol/server";

// A domain's MCP tools. McpService calls register for every request, with the user the access
// token belongs to; tools pass that user id to the domain's services.
export interface McpTools {
  register(server: McpServer, userId: string): void;
}

// A tool result carrying the value both as structured content and as JSON text, for clients that
// only read text.
export function toolResult<T extends Record<string, unknown>>(value: T) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(value) }],
    structuredContent: value,
  };
}
