import { Module, StandardSchemaValidationPipe } from "@nestjs/common";
import { APP_PIPE } from "@nestjs/core";
import { AuthModule } from "./auth/auth.module.ts";
import { HealthModule } from "./health/health.module.ts";
import { McpModule } from "./mcp/mcp.module.ts";

@Module({
  imports: [AuthModule, HealthModule, McpModule],
  providers: [
    // Validates every parameter declared with a Zod schema, e.g. @Body({ schema }), and passes
    // on the parsed value.
    { provide: APP_PIPE, useClass: StandardSchemaValidationPipe },
  ],
})
export class AppModule {}
