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
  type CategoryGroup,
  createCategoryGroupInput,
  type CreateCategoryGroupInput,
  updateCategoryGroupInput,
  type UpdateCategoryGroupInput,
} from "./category-group.contract.ts";
import { CategoryGroupService } from "./category-group.service.ts";

const id = z.uuid();

@Controller("finance/category-groups")
export class CategoryGroupController {
  constructor(private readonly groups: CategoryGroupService) {}

  @Get()
  list(@UserId() userId: string): Promise<CategoryGroup[]> {
    return this.groups.list(userId);
  }

  @Get(":id")
  get(
    @UserId() userId: string,
    @Param("id", { schema: id }) categoryGroupId: string,
  ): Promise<CategoryGroup> {
    return this.groups.get(userId, categoryGroupId);
  }

  @Post()
  create(
    @UserId() userId: string,
    @Body({ schema: createCategoryGroupInput }) input: CreateCategoryGroupInput,
  ): Promise<CategoryGroup> {
    return this.groups.create(userId, input);
  }

  @Patch(":id")
  update(
    @UserId() userId: string,
    @Param("id", { schema: id }) categoryGroupId: string,
    @Body({ schema: updateCategoryGroupInput }) input: UpdateCategoryGroupInput,
  ): Promise<CategoryGroup> {
    return this.groups.update(userId, categoryGroupId, input);
  }

  @Delete(":id")
  @HttpCode(204)
  remove(
    @UserId() userId: string,
    @Param("id", { schema: id }) categoryGroupId: string,
  ): Promise<void> {
    return this.groups.remove(userId, categoryGroupId);
  }
}
