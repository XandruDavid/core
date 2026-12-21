import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { z } from "zod";
import { UserId } from "../../auth/user-id.decorator.ts";
import {
  createTransactionInput,
  type CreateTransactionInput,
  listTransactionsQuery,
  type ListTransactionsQuery,
  type Transaction,
  updateTransactionInput,
  type UpdateTransactionInput,
} from "./transaction.contract.ts";
import { TransactionService } from "./transaction.service.ts";

const id = z.uuid();

@Controller("finance/transactions")
export class TransactionController {
  constructor(private readonly transactions: TransactionService) {}

  @Get()
  list(
    @UserId() userId: string,
    @Query({ schema: listTransactionsQuery }) query: ListTransactionsQuery,
  ): Promise<Transaction[]> {
    return this.transactions.list(userId, query);
  }

  @Get(":id")
  get(
    @UserId() userId: string,
    @Param("id", { schema: id }) transactionId: string,
  ): Promise<Transaction> {
    return this.transactions.get(userId, transactionId);
  }

  @Post()
  create(
    @UserId() userId: string,
    @Body({ schema: createTransactionInput }) input: CreateTransactionInput,
  ): Promise<Transaction> {
    return this.transactions.create(userId, input);
  }

  @Patch(":id")
  update(
    @UserId() userId: string,
    @Param("id", { schema: id }) transactionId: string,
    @Body({ schema: updateTransactionInput }) input: UpdateTransactionInput,
  ): Promise<Transaction> {
    return this.transactions.update(userId, transactionId, input);
  }

  @Delete(":id")
  @HttpCode(204)
  remove(
    @UserId() userId: string,
    @Param("id", { schema: id }) transactionId: string,
  ): Promise<void> {
    return this.transactions.remove(userId, transactionId);
  }
}
