import { Injectable } from "@nestjs/common";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import {
  type McpTools,
  requireAccess,
  toolResult,
} from "../../mcp/mcp-tools.ts";
import { category, updateCategoryInput } from "./category.contract.ts";
import { CategoryService } from "./category.service.ts";
import {
  categoryGroup,
  updateCategoryGroupInput,
} from "./category-group.contract.ts";
import { CategoryGroupService } from "./category-group.service.ts";
import { addCategoriesInput, categoryTree } from "./category-tree.contract.ts";

const id = z.object({ id: z.uuid() });

@Injectable()
export class CategoryTools implements McpTools {
  constructor(
    private readonly categories: CategoryService,
    private readonly groups: CategoryGroupService,
  ) {}

  register(server: McpServer, userId: string): void {
    server.registerTool(
      "list_categories",
      {
        description:
          "Lists the user's categories in their groups. A group's kind says whether its categories hold spending, income, or transfers between the user's own accounts. Each side of a transfer goes in the same transfer category, so with all accounts tracked its transactions add up to about zero.",
        outputSchema: categoryTree,
        annotations: { readOnlyHint: true },
        scopeChallenge: requireAccess("finance", "read"),
      },
      async () => toolResult(await this.categories.tree(userId)),
    );

    server.registerTool(
      "add_categories",
      {
        description:
          "Adds categories to groups, creating the groups that don't exist yet, all or none. Category names are unique across groups. Returns all categories.",
        inputSchema: addCategoriesInput,
        outputSchema: categoryTree,
        scopeChallenge: requireAccess("finance", "write"),
      },
      async (input) => toolResult(await this.categories.addTree(userId, input)),
    );

    server.registerTool(
      "update_category",
      {
        description: "Renames a category or moves it to another group.",
        inputSchema: updateCategoryInput.extend(id.shape),
        outputSchema: category,
        annotations: { idempotentHint: true },
        scopeChallenge: requireAccess("finance", "write"),
      },
      async ({ id, ...input }) =>
        toolResult(await this.categories.update(userId, id, input)),
    );

    server.registerTool(
      "update_category_group",
      {
        description:
          "Renames a category group or changes what kind of categories it holds.",
        inputSchema: updateCategoryGroupInput.extend(id.shape),
        outputSchema: categoryGroup,
        annotations: { idempotentHint: true },
        scopeChallenge: requireAccess("finance", "write"),
      },
      async ({ id, ...input }) =>
        toolResult(await this.groups.update(userId, id, input)),
    );

    server.registerTool(
      "delete_category",
      {
        description:
          "Deletes a category. Its transactions become uncategorised; to merge it into another category, move them there first with update_transactions.",
        inputSchema: id,
        outputSchema: id,
        annotations: { destructiveHint: true },
        scopeChallenge: requireAccess("finance", "write"),
      },
      async ({ id }) => {
        await this.categories.remove(userId, id);
        return toolResult({ id });
      },
    );

    server.registerTool(
      "delete_category_group",
      {
        description:
          "Deletes a category group. Only an empty group can be deleted.",
        inputSchema: id,
        outputSchema: id,
        annotations: { destructiveHint: true },
        scopeChallenge: requireAccess("finance", "write"),
      },
      async ({ id }) => {
        await this.groups.remove(userId, id);
        return toolResult({ id });
      },
    );
  }
}
