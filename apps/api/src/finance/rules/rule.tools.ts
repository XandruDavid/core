import { Injectable } from "@nestjs/common";
import { type McpServer, requireScopes } from "@modelcontextprotocol/server";
import { z } from "zod";
import { type McpTools, toolResult } from "../../mcp/mcp-tools.ts";
import {
  applyRulesInput,
  applyRulesResult,
  createRuleInput,
  rule,
  updateRuleInput,
} from "./rule.contract.ts";
import { RuleService } from "./rule.service.ts";

const ruleId = z.object({ id: z.uuid() });

const howRulesWork =
  "Rules set the payee, category, transfer or notes of imported transactions whose bank data matches all their conditions. They run when rows are imported; past transactions change only through apply_rules. Rules have no order: when matching rules set a field to different values, the field is left as if no rule set it and reported as a conflict. Rules with a payee condition match the payee set by the other rules.";

@Injectable()
export class RuleTools implements McpTools {
  constructor(private readonly rules: RuleService) {}

  register(server: McpServer, userId: string): void {
    server.registerTool(
      "list_rules",
      {
        description: `Lists the user's rules. ${howRulesWork}`,
        outputSchema: z.object({ rules: z.array(rule) }),
        annotations: { readOnlyHint: true },
        scopeChallenge: requireScopes("finance:read"),
      },
      async () => toolResult({ rules: await this.rules.list(userId) }),
    );

    server.registerTool(
      "create_rule",
      {
        description: `Creates a rule. ${howRulesWork} Only create rules the user confirmed. Afterwards, offer to apply it to past transactions with apply_rules (ruleId, dryRun first).`,
        inputSchema: createRuleInput,
        outputSchema: rule,
        scopeChallenge: requireScopes("finance:write"),
      },
      async (input) => toolResult(await this.rules.create(userId, input)),
    );

    server.registerTool(
      "update_rule",
      {
        description:
          "Replaces a rule's conditions or actions. Past transactions don't change until apply_rules.",
        inputSchema: updateRuleInput.extend(ruleId.shape),
        outputSchema: rule,
        annotations: { idempotentHint: true },
        scopeChallenge: requireScopes("finance:write"),
      },
      async ({ id, ...input }) =>
        toolResult(await this.rules.update(userId, id, input)),
    );

    server.registerTool(
      "delete_rule",
      {
        description:
          "Deletes a rule. Transactions it already changed stay as they are.",
        inputSchema: ruleId,
        outputSchema: ruleId,
        annotations: { destructiveHint: true },
        scopeChallenge: requireScopes("finance:write"),
      },
      async ({ id }) => {
        await this.rules.remove(userId, id);
        return toolResult({ id });
      },
    );

    server.registerTool(
      "apply_rules",
      {
        description:
          "Applies all rules to past imported transactions as if they were imported now, optionally only those one rule matches, in one account or date range. By default only fields still as imported change, keeping the user's edits; override changes every field the rules set. Use dryRun first and show the user what would change.",
        inputSchema: applyRulesInput,
        outputSchema: applyRulesResult,
        annotations: { idempotentHint: true },
        scopeChallenge: requireScopes("finance:write"),
      },
      async (input) => toolResult(await this.rules.apply(userId, input)),
    );
  }
}
