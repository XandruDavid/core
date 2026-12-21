import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from "@nestjs/common";
import { z } from "zod";
import { UserId } from "../../auth/user-id.decorator.ts";
import {
  type Category,
  createCategoryInput,
  type CreateCategoryInput,
  updateCategoryInput,
  type UpdateCategoryInput,
} from "./category.contract.ts";
import { CategoryService } from "./category.service.ts";

const id = z.uuid();

@Controller("finance/categories")
export class CategoryController {
  constructor(private readonly categories: CategoryService) {}

  @Get()
  list(@UserId() userId: string): Promise<Category[]> {
    return this.categories.list(userId);
  }

  @Get(":id")
  get(
    @UserId() userId: string,
    @Param("id", { schema: id }) categoryId: string,
  ): Promise<Category> {
    return this.categories.get(userId, categoryId);
  }

  @Post()
  create(
    @UserId() userId: string,
    @Body({ schema: createCategoryInput }) input: CreateCategoryInput,
  ): Promise<Category> {
    return this.categories.create(userId, input);
  }

  @Patch(":id")
  update(
    @UserId() userId: string,
    @Param("id", { schema: id }) categoryId: string,
    @Body({ schema: updateCategoryInput }) input: UpdateCategoryInput,
  ): Promise<Category> {
    return this.categories.update(userId, categoryId, input);
  }

  @Delete(":id")
  @HttpCode(204)
  remove(
    @UserId() userId: string,
    @Param("id", { schema: id }) categoryId: string,
  ): Promise<void> {
    return this.categories.remove(userId, categoryId);
  }
}
