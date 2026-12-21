import { z } from "zod";

// The category group API's shapes, shared by the REST controller and the MCP tools.

export const categoryGroup = z.object({
  id: z.uuid(),
  name: z.string(),
  isIncome: z.boolean(),
  position: z.int(),
});
export type CategoryGroup = z.infer<typeof categoryGroup>;

export const createCategoryGroupInput = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(1).max(100),
  isIncome: z
    .boolean()
    .optional()
    .describe(
      "Whether the group holds income categories. A user has at most one.",
    ),
  position: z.int().min(0).optional().describe("Sort order, lowest first"),
});
export type CreateCategoryGroupInput = z.infer<typeof createCategoryGroupInput>;

export const updateCategoryGroupInput = createCategoryGroupInput
  .omit({ id: true })
  .partial();
export type UpdateCategoryGroupInput = z.infer<typeof updateCategoryGroupInput>;
