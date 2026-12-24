import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
} from "@nestjs/common";
import { z } from "zod";
import { UserId } from "../../auth/user-id.decorator.ts";
import {
  type Account,
  createAccountInput,
  type CreateAccountInput,
  noteBalanceInput,
  type NoteBalanceInput,
  updateAccountInput,
  type UpdateAccountInput,
} from "./account.contract.ts";
import { AccountService } from "./account.service.ts";

const id = z.uuid();
const date = z.iso.date();

@Controller("finance/accounts")
export class AccountController {
  constructor(private readonly accounts: AccountService) {}

  @Get()
  list(@UserId() userId: string): Promise<Account[]> {
    return this.accounts.list(userId);
  }

  @Get(":id")
  get(
    @UserId() userId: string,
    @Param("id", { schema: id }) accountId: string,
  ): Promise<Account> {
    return this.accounts.get(userId, accountId);
  }

  @Post()
  create(
    @UserId() userId: string,
    @Body({ schema: createAccountInput }) input: CreateAccountInput,
  ): Promise<Account> {
    return this.accounts.create(userId, input);
  }

  @Patch(":id")
  update(
    @UserId() userId: string,
    @Param("id", { schema: id }) accountId: string,
    @Body({ schema: updateAccountInput }) input: UpdateAccountInput,
  ): Promise<Account> {
    return this.accounts.update(userId, accountId, input);
  }

  @Put(":id/noted-balances/:date")
  noteBalance(
    @UserId() userId: string,
    @Param("id", { schema: id }) accountId: string,
    @Param("date", { schema: date }) day: string,
    @Body({ schema: noteBalanceInput }) { balance }: NoteBalanceInput,
  ): Promise<Account> {
    return this.accounts.noteBalance(userId, accountId, day, balance);
  }

  @Delete(":id/noted-balances/:date")
  removeNotedBalance(
    @UserId() userId: string,
    @Param("id", { schema: id }) accountId: string,
    @Param("date", { schema: date }) day: string,
  ): Promise<Account> {
    return this.accounts.noteBalance(userId, accountId, day, null);
  }

  @Delete(":id")
  @HttpCode(204)
  remove(
    @UserId() userId: string,
    @Param("id", { schema: id }) accountId: string,
  ): Promise<void> {
    return this.accounts.remove(userId, accountId);
  }
}
