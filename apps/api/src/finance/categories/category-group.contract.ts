import { z } from "zod";

// The category group API's shapes, shared by the REST controller and the MCP tools.

export const categoryKinds = ["spending", "income", "transfer"] as const;
const kind = z
  .enum(categoryKinds)
  .describe(
    "What the group's categories hold: spending (refunds included), income, or transfers between the user's own accounts, which count as neither",
  );

export const categoryGroup = z.object({
  id: z.uuid(),
  name: z.string(),
  kind,
});
export type CategoryGroup = z.infer<typeof categoryGroup>;

export const createCategoryGroupInput = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(1).max(100),
  kind: kind.optional(),
});
export type CreateCategoryGroupInput = z.infer<typeof createCategoryGroupInput>;

export const updateCategoryGroupInput = createCategoryGroupInput
  .omit({ id: true })
  .partial();
export type UpdateCategoryGroupInput = z.infer<typeof updateCategoryGroupInput>;
