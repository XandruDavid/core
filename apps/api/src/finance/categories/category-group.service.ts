import { ConflictException, Injectable } from "@nestjs/common";
import { and, asc, eq } from "drizzle-orm";
import { db } from "../../database/database.ts";
import { constraintErrors, found } from "../../database/errors.ts";
import { categories, categoryGroups } from "../finance.schema.ts";
import type {
  CategoryGroup,
  CreateCategoryGroupInput,
  UpdateCategoryGroupInput,
} from "./category-group.contract.ts";

// The columns a group is returned with; internal ones like user_id stay out.
const columns = {
  id: categoryGroups.id,
  name: categoryGroups.name,
  isIncome: categoryGroups.isIncome,
  position: categoryGroups.position,
};

const notFound = "Category group not found";
const conflict = constraintErrors({
  category_group_user_id_name_key: "A category group with this name exists",
  category_group_income_key: "There is already an income group",
});

// Every method takes the acting user's id first and only sees that user's groups.
@Injectable()
export class CategoryGroupService {
  list(userId: string): Promise<CategoryGroup[]> {
    return db
      .select(columns)
      .from(categoryGroups)
      .where(eq(categoryGroups.userId, userId))
      .orderBy(asc(categoryGroups.position), asc(categoryGroups.name));
  }

  async get(userId: string, id: string): Promise<CategoryGroup> {
    const [row] = await db
      .select(columns)
      .from(categoryGroups)
      .where(and(eq(categoryGroups.id, id), eq(categoryGroups.userId, userId)));
    return found(row, notFound);
  }

  async create(
    userId: string,
    input: CreateCategoryGroupInput,
  ): Promise<CategoryGroup> {
    const [row] = await db
      .insert(categoryGroups)
      .values({ ...input, userId })
      .returning(columns)
      .catch(conflict);
    return found(row, notFound);
  }

  async update(
    userId: string,
    id: string,
    input: UpdateCategoryGroupInput,
  ): Promise<CategoryGroup> {
    if (Object.keys(input).length === 0) return this.get(userId, id);
    const [row] = await db
      .update(categoryGroups)
      .set(input)
      .where(and(eq(categoryGroups.id, id), eq(categoryGroups.userId, userId)))
      .returning(columns)
      .catch(conflict);
    return found(row, notFound);
  }

  // Only an empty group can be deleted, so no category is deleted by accident.
  async remove(userId: string, id: string): Promise<void> {
    await this.get(userId, id);
    const [category] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(and(eq(categories.userId, userId), eq(categories.groupId, id)))
      .limit(1);
    if (category) {
      throw new ConflictException(
        "The group still has categories; move or delete them first",
      );
    }
    await db
      .delete(categoryGroups)
      .where(and(eq(categoryGroups.id, id), eq(categoryGroups.userId, userId)));
  }
}
