import { Injectable } from "@nestjs/common";
import { type McpServer, requireScopes } from "@modelcontextprotocol/server";
import { z } from "zod";
import { type McpTools, toolResult } from "../../mcp/mcp-tools.ts";
import { payee, createPayeeInput, updatePayeeInput } from "./payee.contract.ts";
import { PayeeService } from "./payee.service.ts";

const payeeId = z.object({ id: z.uuid() });

@Injectable()
export class PayeeTools implements McpTools {
  constructor(private readonly payees: PayeeService) {}

  register(server: McpServer, userId: string): void {
    server.registerTool(
      "list_payees",
      {
        description:
          "Lists the user's payees: the people and businesses money goes to or comes from.",
        outputSchema: z.object({ payees: z.array(payee) }),
        annotations: { readOnlyHint: true },
        scopeChallenge: requireScopes("finance:read"),
      },
      async () => toolResult({ payees: await this.payees.list(userId) }),
    );

    server.registerTool(
      "create_payee",
      {
        description: "Creates a payee.",
        inputSchema: createPayeeInput,
        outputSchema: payee,
        scopeChallenge: requireScopes("finance:write"),
      },
      async (input) => toolResult(await this.payees.create(userId, input)),
    );

    server.registerTool(
      "update_payee",
      {
        description: "Renames a payee.",
        inputSchema: updatePayeeInput.extend(payeeId.shape),
        outputSchema: payee,
        annotations: { idempotentHint: true },
        scopeChallenge: requireScopes("finance:write"),
      },
      async ({ id, ...input }) =>
        toolResult(await this.payees.update(userId, id, input)),
    );

    server.registerTool(
      "delete_payee",
      {
        description: "Deletes a payee.",
        inputSchema: payeeId,
        outputSchema: payeeId,
        annotations: { destructiveHint: true },
        scopeChallenge: requireScopes("finance:write"),
      },
      async ({ id }) => {
        await this.payees.remove(userId, id);
        return toolResult({ id });
      },
    );
  }
}
