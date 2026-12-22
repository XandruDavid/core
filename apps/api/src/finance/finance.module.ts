import { Module } from "@nestjs/common";
import { AccountController } from "./accounts/account.controller.ts";
import { AccountService } from "./accounts/account.service.ts";
import { AccountTools } from "./accounts/account.tools.ts";
import { CategoryController } from "./categories/category.controller.ts";
import { CategoryService } from "./categories/category.service.ts";
import { CategoryTools } from "./categories/category.tools.ts";
import { CategoryGroupController } from "./categories/category-group.controller.ts";
import { CategoryGroupService } from "./categories/category-group.service.ts";
import { FinanceTools } from "./finance.tools.ts";
import { ImportController } from "./imports/import.controller.ts";
import { ImportService } from "./imports/import.service.ts";
import { ImportTools } from "./imports/import.tools.ts";
import { UploadsModule } from "../uploads/uploads.module.ts";
import { ReviewTools } from "./review/review.tools.ts";
import { TransactionController } from "./transactions/transaction.controller.ts";
import { TransactionService } from "./transactions/transaction.service.ts";
import { TransactionTools } from "./transactions/transaction.tools.ts";

@Module({
  imports: [UploadsModule],
  controllers: [
    AccountController,
    CategoryGroupController,
    CategoryController,
    TransactionController,
    ImportController,
  ],
  providers: [
    AccountService,
    AccountTools,
    CategoryGroupService,
    CategoryService,
    CategoryTools,
    TransactionService,
    TransactionTools,
    ImportService,
    ImportTools,
    ReviewTools,
    FinanceTools,
  ],
  exports: [FinanceTools],
})
export class FinanceModule {}
