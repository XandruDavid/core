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
  applyRulesInput,
  type ApplyRulesInput,
  type ApplyRulesResult,
  createRuleInput,
  type CreateRuleInput,
  type Rule,
  updateRuleInput,
  type UpdateRuleInput,
} from "./rule.contract.ts";
import { RuleService } from "./rule.service.ts";

const id = z.uuid();

@Controller("finance/rules")
export class RuleController {
  constructor(private readonly rules: RuleService) {}

  @Get()
  list(@UserId() userId: string): Promise<Rule[]> {
    return this.rules.list(userId);
  }

  @Get(":id")
  get(
    @UserId() userId: string,
    @Param("id", { schema: id }) ruleId: string,
  ): Promise<Rule> {
    return this.rules.get(userId, ruleId);
  }

  @Post()
  create(
    @UserId() userId: string,
    @Body({ schema: createRuleInput }) input: CreateRuleInput,
  ): Promise<Rule> {
    return this.rules.create(userId, input);
  }

  // Applies the rules to past imported transactions.
  @Post("apply")
  @HttpCode(200)
  apply(
    @UserId() userId: string,
    @Body({ schema: applyRulesInput }) input: ApplyRulesInput,
  ): Promise<ApplyRulesResult> {
    return this.rules.apply(userId, input);
  }

  @Patch(":id")
  update(
    @UserId() userId: string,
    @Param("id", { schema: id }) ruleId: string,
    @Body({ schema: updateRuleInput }) input: UpdateRuleInput,
  ): Promise<Rule> {
    return this.rules.update(userId, ruleId, input);
  }

  @Delete(":id")
  @HttpCode(204)
  remove(
    @UserId() userId: string,
    @Param("id", { schema: id }) ruleId: string,
  ): Promise<void> {
    return this.rules.remove(userId, ruleId);
  }
}
