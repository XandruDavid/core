import { Module } from "@nestjs/common";
import { FinanceModule } from "../finance/finance.module.ts";
import { McpController } from "./mcp.controller.ts";
import { McpService } from "./mcp.service.ts";

@Module({
  imports: [FinanceModule],
  controllers: [McpController],
  providers: [McpService],
})
export class McpModule {}
