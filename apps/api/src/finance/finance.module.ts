import { Module } from "@nestjs/common";
import { AccountController } from "./accounts/account.controller.ts";
import { AccountService } from "./accounts/account.service.ts";
import { AccountTools } from "./accounts/account.tools.ts";
import { FinanceTools } from "./finance.tools.ts";

@Module({
  controllers: [AccountController],
  providers: [AccountService, AccountTools, FinanceTools],
  exports: [FinanceTools],
})
export class FinanceModule {}
