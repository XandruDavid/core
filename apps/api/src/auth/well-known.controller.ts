import { Controller, Get, Req, Res } from "@nestjs/common";
import { AllowAnonymous } from "@thallesp/nestjs-better-auth";
import { toNodeHandler } from "better-auth/node";
import type { Request, Response } from "express";
import { auth } from "./auth.js";

// OAuth discovery documents must sit at the site root, outside Better Auth's /api/auth mount, so
// MCP clients can find them: /.well-known/oauth-protected-resource[/mcp] and
// /.well-known/oauth-authorization-server/api/auth. Better Auth's plugins answer them.
@AllowAnonymous()
@Controller(".well-known")
export class WellKnownController {
  private readonly handle = toNodeHandler(auth);

  @Get("*path")
  serve(@Req() request: Request, @Res() response: Response): Promise<void> {
    return this.handle(request, response);
  }
}
