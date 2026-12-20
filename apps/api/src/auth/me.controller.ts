import { Controller, Get } from "@nestjs/common";
import { Session, type UserSession } from "@thallesp/nestjs-better-auth";
import type { auth } from "./auth.js";

@Controller("me")
export class MeController {
  @Get()
  me(
    @Session() session: UserSession<typeof auth>,
  ): UserSession<typeof auth>["user"] {
    return session.user;
  }
}
