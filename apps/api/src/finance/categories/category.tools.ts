import { Injectable } from "@nestjs/common";
import { type McpServer, requireScopes } from "@modelcontextprotocol/server";
import { z } from "zod";
import { type McpTools, toolResult } from "../../mcp/mcp-tools.ts";
import {
  category,
  createCategoryInput,
  updateCategoryInput,
} from "./category.contract.ts";
import { CategoryService } from "./category.service.ts";

const categoryId = z.object({ id: z.uuid() });

@Injectable()
export class CategoryTools implements McpTools {
  constructor(private readonly categories: CategoryService) {}

  register(server: McpServer, userId: string): void {
    server.registerTool(
      "list_categories",
      {
        description:
          "Lists the user's categories, in display order. Each belongs to a category group.",
        outputSchema: z.object({ categories: z.array(category) }),
        annotations: { readOnlyHint: true },
        scopeChallenge: requireScopes("finance:read"),
      },
      async () =>
        toolResult({ categories: await this.categories.list(userId) }),
    );

    server.registerTool(
      "create_category",
      {
        description: "Creates a category in a category group.",
        inputSchema: createCategoryInput,
        outputSchema: category,
        scopeChallenge: requireScopes("finance:write"),
      },
      async (input) => toolResult(await this.categories.create(userId, input)),
    );

    server.registerTool(
      "update_category",
      {
        description:
          "Renames a category, moves it to another group, or changes its display order.",
        inputSchema: updateCategoryInput.extend(categoryId.shape),
        outputSchema: category,
        annotations: { idempotentHint: true },
        scopeChallenge: requireScopes("finance:write"),
      },
      async ({ id, ...input }) =>
        toolResult(await this.categories.update(userId, id, input)),
    );

    server.registerTool(
      "delete_category",
      {
        description: "Deletes a category.",
        inputSchema: categoryId,
        outputSchema: categoryId,
        annotations: { destructiveHint: true },
        scopeChallenge: requireScopes("finance:write"),
      },
      async ({ id }) => {
        await this.categories.remove(userId, id);
        return toolResult({ id });
      },
    );
  }
}
