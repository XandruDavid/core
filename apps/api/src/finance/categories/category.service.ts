import { Injectable } from "@nestjs/common";
import { and, asc, eq } from "drizzle-orm";
import { db } from "../../database/database.ts";
import { conflicts, found } from "../../database/errors.ts";
import { categories } from "../finance.schema.ts";
import type {
  Category,
  CreateCategoryInput,
  UpdateCategoryInput,
} from "./category.contract.ts";
import { CategoryGroupService } from "./category-group.service.ts";

// The columns a category is returned with; internal ones like user_id stay out.
const columns = {
  id: categories.id,
  groupId: categories.groupId,
  name: categories.name,
  position: categories.position,
};

const notFound = "Category not found";
const conflict = conflicts({
  category_user_id_name_key: "A category with this name exists",
});

// Every method takes the acting user's id first and only sees that user's categories.
@Injectable()
export class CategoryService {
  constructor(private readonly groups: CategoryGroupService) {}

  list(userId: string): Promise<Category[]> {
    return db
      .select(columns)
      .from(categories)
      .where(eq(categories.userId, userId))
      .orderBy(asc(categories.position), asc(categories.name));
  }

  async get(userId: string, id: string): Promise<Category> {
    const [row] = await db
      .select(columns)
      .from(categories)
      .where(and(eq(categories.id, id), eq(categories.userId, userId)));
    return found(row, notFound);
  }

  async create(userId: string, input: CreateCategoryInput): Promise<Category> {
    // A clear 404 for a group that isn't the user's; the composite foreign key backs this up.
    await this.groups.get(userId, input.groupId);
    const [row] = await db
      .insert(categories)
      .values({ ...input, userId })
      .returning(columns)
      .catch(conflict);
    return found(row, notFound);
  }

  async update(
    userId: string,
    id: string,
    input: UpdateCategoryInput,
  ): Promise<Category> {
    if (Object.keys(input).length === 0) return this.get(userId, id);
    if (input.groupId) await this.groups.get(userId, input.groupId);
    const [row] = await db
      .update(categories)
      .set(input)
      .where(and(eq(categories.id, id), eq(categories.userId, userId)))
      .returning(columns)
      .catch(conflict);
    return found(row, notFound);
  }

  async remove(userId: string, id: string): Promise<void> {
    const [row] = await db
      .delete(categories)
      .where(and(eq(categories.id, id), eq(categories.userId, userId)))
      .returning({ id: categories.id });
    found(row, notFound);
  }
}
