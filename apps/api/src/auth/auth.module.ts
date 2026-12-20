import { Module } from "@nestjs/common";
import { AuthModule as BetterAuthModule } from "@thallesp/nestjs-better-auth";
import { auth } from "./auth.js";
import { MeController } from "./me.controller.js";
import { WellKnownController } from "./well-known.controller.js";

// Mounts Better Auth at /api/auth/* and registers a global guard: every route needs a
// session unless marked @AllowAnonymous().
@Module({
  imports: [
    BetterAuthModule.forRoot({
      auth,
      // CORS for every route, auth included, comes from enableCors in main.ts.
      disableTrustedOriginsCors: true,
    }),
  ],
  controllers: [MeController, WellKnownController],
})
export class AuthModule {}
