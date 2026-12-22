import { z } from "zod";
import { category } from "./category.contract.ts";
import {
  categoryGroup,
  createCategoryGroupInput,
} from "./category-group.contract.ts";

// Categories nested in their groups: how an agent reads them and sets them up in one go.

export const categoryTree = z.object({
  groups: z.array(
    categoryGroup.extend({
      categories: z.array(category.omit({ groupId: true })),
    }),
  ),
});
export type CategoryTree = z.infer<typeof categoryTree>;

export const addCategoriesInput = z.object({
  groups: z
    .array(
      createCategoryGroupInput.omit({ id: true }).extend({
        categories: z.array(z.string().trim().min(1).max(100)),
      }),
    )
    .min(1),
});
export type AddCategoriesInput = z.infer<typeof addCategoriesInput>;
