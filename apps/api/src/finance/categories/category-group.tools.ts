import { Injectable } from "@nestjs/common";
import { type McpServer, requireScopes } from "@modelcontextprotocol/server";
import { z } from "zod";
import { type McpTools, toolResult } from "../../mcp/mcp-tools.ts";
import {
  categoryGroup,
  createCategoryGroupInput,
  updateCategoryGroupInput,
} from "./category-group.contract.ts";
import { CategoryGroupService } from "./category-group.service.ts";

const categoryGroupId = z.object({ id: z.uuid() });

@Injectable()
export class CategoryGroupTools implements McpTools {
  constructor(private readonly groups: CategoryGroupService) {}

  register(server: McpServer, userId: string): void {
    server.registerTool(
      "list_category_groups",
      {
        description:
          "Lists the user's category groups and what kind of categories each holds.",
        outputSchema: z.object({ groups: z.array(categoryGroup) }),
        annotations: { readOnlyHint: true },
        scopeChallenge: requireScopes("finance:read"),
      },
      async () => toolResult({ groups: await this.groups.list(userId) }),
    );

    server.registerTool(
      "create_category_group",
      {
        description:
          "Creates a category group for spending (the default), income or transfer categories.",
        inputSchema: createCategoryGroupInput,
        outputSchema: categoryGroup,
        scopeChallenge: requireScopes("finance:write"),
      },
      async (input) => toolResult(await this.groups.create(userId, input)),
    );

    server.registerTool(
      "update_category_group",
      {
        description:
          "Renames a category group or changes what kind of categories it holds.",
        inputSchema: updateCategoryGroupInput.extend(categoryGroupId.shape),
        outputSchema: categoryGroup,
        annotations: { idempotentHint: true },
        scopeChallenge: requireScopes("finance:write"),
      },
      async ({ id, ...input }) =>
        toolResult(await this.groups.update(userId, id, input)),
    );

    server.registerTool(
      "delete_category_group",
      {
        description:
          "Deletes a category group. Only an empty group can be deleted.",
        inputSchema: categoryGroupId,
        outputSchema: categoryGroupId,
        annotations: { destructiveHint: true },
        scopeChallenge: requireScopes("finance:write"),
      },
      async ({ id }) => {
        await this.groups.remove(userId, id);
        return toolResult({ id });
      },
    );
  }
}
