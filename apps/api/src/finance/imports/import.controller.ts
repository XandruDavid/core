import { Body, Controller, HttpCode, Post } from "@nestjs/common";
import { UserId } from "../../auth/user-id.decorator.ts";
import {
  type ImportResult,
  importTransactionsInput,
  type ImportTransactionsInput,
} from "./import.contract.ts";
import { ImportService } from "./import.service.ts";

@Controller("finance/imports")
export class ImportController {
  constructor(private readonly imports: ImportService) {}

  @Post()
  @HttpCode(200)
  import(
    @UserId() userId: string,
    @Body({ schema: importTransactionsInput }) input: ImportTransactionsInput,
  ): Promise<ImportResult> {
    return this.imports.import(userId, input);
  }
}
