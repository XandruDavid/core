import { Controller, Get } from "@nestjs/common";
import { AllowAnonymous } from "@thallesp/nestjs-better-auth";
import { sql } from "drizzle-orm";
import { db } from "../database/database.ts";

export interface HealthResponse {
  status: "ok";
}

@AllowAnonymous()
@Controller("health")
export class HealthController {
  // Railway sends traffic to a new deploy only once this succeeds, so it checks the database too.
  @Get()
  async check(): Promise<HealthResponse> {
    await db.execute(sql`select 1`);
    return { status: "ok" };
  }
}
