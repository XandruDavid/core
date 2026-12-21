import { Module } from "@nestjs/common";
import { AccountController } from "./accounts/account.controller.ts";
import { AccountService } from "./accounts/account.service.ts";
import { AccountTools } from "./accounts/account.tools.ts";
import { CategoryController } from "./categories/category.controller.ts";
import { CategoryService } from "./categories/category.service.ts";
import { CategoryTools } from "./categories/category.tools.ts";
import { CategoryGroupController } from "./categories/category-group.controller.ts";
import { CategoryGroupService } from "./categories/category-group.service.ts";
import { CategoryGroupTools } from "./categories/category-group.tools.ts";
import { FinanceTools } from "./finance.tools.ts";
import { PayeeController } from "./payees/payee.controller.ts";
import { PayeeService } from "./payees/payee.service.ts";
import { PayeeTools } from "./payees/payee.tools.ts";

@Module({
  controllers: [
    AccountController,
    CategoryGroupController,
    CategoryController,
    PayeeController,
  ],
  providers: [
    AccountService,
    AccountTools,
    CategoryGroupService,
    CategoryGroupTools,
    CategoryService,
    CategoryTools,
    PayeeService,
    PayeeTools,
    FinanceTools,
  ],
  exports: [FinanceTools],
})
export class FinanceModule {}
