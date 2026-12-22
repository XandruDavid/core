import type {
  McpServer,
  ScopeChallengeHandler,
} from "@modelcontextprotocol/server";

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

// Lets a tool run only with its domain's read or write scope. Otherwise the client is asked to
// authorize again for everything it has plus both of the domain's scopes: it requests exactly the
// scopes named here, so naming only the missing one would trade the others for it.
export function requireAccess(
  domain: string,
  access: "read" | "write",
): ScopeChallengeHandler {
  const required = `${domain}:${access}`;
  const scopes = [`${domain}:read`, `${domain}:write`];
  return ({ authInfo }) => {
    if (!authInfo || authInfo.scopes.includes(required)) return undefined;
    const others = new Set([...scopes, ...authInfo.scopes]);
    others.delete(required);
    return { scopes: [required, ...others] };
  };
}
