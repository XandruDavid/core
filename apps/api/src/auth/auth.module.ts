import { Module } from "@nestjs/common";
import { AuthModule as BetterAuthModule } from "@thallesp/nestjs-better-auth";
import { auth } from "./auth.ts";
import { MeController } from "./me.controller.ts";
import { WellKnownController } from "./well-known.controller.ts";

// Mounts Better Auth at /api/auth/* and registers a global guard: every route needs a
// session unless marked @AllowAnonymous().
@Module({
  imports: [
    BetterAuthModule.forRoot({
      auth,
      // CORS for every route, auth included, comes from enableCors in main.ts.
      disableTrustedOriginsCors: true,
      // Express's 100kb default is too small for a bank export sent as JSON (a year of N26 is ~80kb).
      bodyParser: { json: { limit: "5mb" } },
    }),
  ],
  controllers: [MeController, WellKnownController],
})
export class AuthModule {}
