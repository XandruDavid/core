import { z } from "zod";

// The category API's shapes, shared by the REST controller and the MCP tools.

export const category = z.object({
  id: z.uuid(),
  groupId: z.uuid(),
  name: z.string(),
});
export type Category = z.infer<typeof category>;

export const createCategoryInput = z.object({
  id: z.uuid().optional(),
  groupId: z.uuid(),
  name: z.string().trim().min(1).max(100),
});
export type CreateCategoryInput = z.infer<typeof createCategoryInput>;

export const updateCategoryInput = createCategoryInput
  .omit({ id: true })
  .partial();
export type UpdateCategoryInput = z.infer<typeof updateCategoryInput>;
