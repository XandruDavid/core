import { ConflictException, Injectable } from "@nestjs/common";
import { and, asc, eq } from "drizzle-orm";
import { db } from "../../database/database.ts";
import { constraintErrors, found } from "../../database/errors.ts";
import { categories, categoryGroups, transactions } from "../finance.schema.ts";
import type {
  Category,
  CreateCategoryInput,
  UpdateCategoryInput,
} from "./category.contract.ts";
import type {
  AddCategoriesInput,
  CategoryTree,
} from "./category-tree.contract.ts";

// The columns a category is returned with; internal ones like user_id stay out.
const columns = {
  id: categories.id,
  groupId: categories.groupId,
  name: categories.name,
};

const notFound = "Category not found";
const conflict = constraintErrors({
  category_user_id_name_key: "A category with this name exists",
  category_group_fk: "Category group not found",
});

// Every method takes the acting user's id first and only sees that user's categories.
@Injectable()
export class CategoryService {
  list(userId: string): Promise<Category[]> {
    return db
      .select(columns)
      .from(categories)
      .where(eq(categories.userId, userId))
      .orderBy(asc(categories.name));
  }

  async get(userId: string, id: string): Promise<Category> {
    const [row] = await db
      .select(columns)
      .from(categories)
      .where(and(eq(categories.id, id), eq(categories.userId, userId)));
    return found(row, notFound);
  }

  async create(userId: string, input: CreateCategoryInput): Promise<Category> {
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
    const [row] = await db
      .update(categories)
      .set(input)
      .where(and(eq(categories.id, id), eq(categories.userId, userId)))
      .returning(columns)
      .catch(conflict);
    return found(row, notFound);
  }

  // Every group with its categories, empty groups included.
  async tree(userId: string): Promise<CategoryTree> {
    const [groups, rows] = await Promise.all([
      db
        .select({
          id: categoryGroups.id,
          name: categoryGroups.name,
          kind: categoryGroups.kind,
        })
        .from(categoryGroups)
        .where(eq(categoryGroups.userId, userId))
        .orderBy(asc(categoryGroups.kind), asc(categoryGroups.name)),
      this.list(userId),
    ]);
    const byGroup = Map.groupBy(rows, ({ groupId }) => groupId);
    return {
      groups: groups.map((group) => ({
        ...group,
        categories: (byGroup.get(group.id) ?? []).map(({ id, name }) => ({
          id,
          name,
        })),
      })),
    };
  }

  // Adds categories to groups found by name, creating missing groups. Adds all or none.
  async addTree(
    userId: string,
    { groups }: AddCategoriesInput,
  ): Promise<CategoryTree> {
    await db.transaction(async (tx) => {
      for (const { name, kind, categories: names } of groups) {
        await tx
          .insert(categoryGroups)
          .values({ userId, name, kind })
          .onConflictDoNothing();
        const [row] = await tx
          .select({ id: categoryGroups.id, kind: categoryGroups.kind })
          .from(categoryGroups)
          .where(
            and(
              eq(categoryGroups.userId, userId),
              eq(categoryGroups.name, name),
            ),
          );
        const group = found(row, "Category group not found");
        if (kind && kind !== group.kind) {
          throw new ConflictException(
            `The group "${name}" exists with the kind ${group.kind}`,
          );
        }
        if (names.length > 0) {
          await tx
            .insert(categories)
            .values(
              names.map((category) => ({
                userId,
                groupId: group.id,
                name: category,
              })),
            )
            .catch(conflict);
        }
      }
    });
    return this.tree(userId);
  }

  // Its transactions become uncategorised.
  async remove(userId: string, id: string): Promise<void> {
    await db.transaction(async (tx) => {
      await tx
        .update(transactions)
        .set({ categoryId: null })
        .where(
          and(eq(transactions.userId, userId), eq(transactions.categoryId, id)),
        );
      const [row] = await tx
        .delete(categories)
        .where(and(eq(categories.id, id), eq(categories.userId, userId)))
        .returning({ id: categories.id });
      found(row, notFound);
    });
  }
}
