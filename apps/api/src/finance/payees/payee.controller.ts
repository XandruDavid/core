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
  type Payee,
  createPayeeInput,
  type CreatePayeeInput,
  updatePayeeInput,
  type UpdatePayeeInput,
} from "./payee.contract.ts";
import { PayeeService } from "./payee.service.ts";

const id = z.uuid();

@Controller("finance/payees")
export class PayeeController {
  constructor(private readonly payees: PayeeService) {}

  @Get()
  list(@UserId() userId: string): Promise<Payee[]> {
    return this.payees.list(userId);
  }

  @Get(":id")
  get(
    @UserId() userId: string,
    @Param("id", { schema: id }) payeeId: string,
  ): Promise<Payee> {
    return this.payees.get(userId, payeeId);
  }

  @Post()
  create(
    @UserId() userId: string,
    @Body({ schema: createPayeeInput }) input: CreatePayeeInput,
  ): Promise<Payee> {
    return this.payees.create(userId, input);
  }

  @Patch(":id")
  update(
    @UserId() userId: string,
    @Param("id", { schema: id }) payeeId: string,
    @Body({ schema: updatePayeeInput }) input: UpdatePayeeInput,
  ): Promise<Payee> {
    return this.payees.update(userId, payeeId, input);
  }

  @Delete(":id")
  @HttpCode(204)
  remove(
    @UserId() userId: string,
    @Param("id", { schema: id }) payeeId: string,
  ): Promise<void> {
    return this.payees.remove(userId, payeeId);
  }
}
