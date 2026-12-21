import { Module } from "@nestjs/common";
import { AuthModule } from "./auth/auth.module.ts";
import { HealthModule } from "./health/health.module.ts";
import { McpModule } from "./mcp/mcp.module.ts";

@Module({
  imports: [AuthModule, HealthModule, McpModule],
})
export class AppModule {}
