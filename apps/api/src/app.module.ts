import { Module } from "@nestjs/common";
import { AuthModule } from "./auth/auth.module.js";
import { HealthModule } from "./health/health.module.js";
import { McpModule } from "./mcp/mcp.module.js";

@Module({
  imports: [AuthModule, HealthModule, McpModule],
})
export class AppModule {}
