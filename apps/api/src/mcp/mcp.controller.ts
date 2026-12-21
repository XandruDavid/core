import { All, Controller, Req, Res } from "@nestjs/common";
import { requireMcpAuth } from "@better-auth/mcp";
import { AllowAnonymous } from "@thallesp/nestjs-better-auth";
import { toNodeHandler } from "better-auth/node";
import type { Request, Response } from "express";
import { auth, mcpResource } from "../auth/auth.ts";
import { McpService } from "./mcp.service.ts";

// The session-cookie guard is skipped: MCP clients send a bearer access token,
// which requireMcpAuth verifies (answering 401 with the discovery challenge otherwise).
@AllowAnonymous()
@Controller("mcp")
export class McpController {
  private readonly handle: ReturnType<typeof toNodeHandler>;

  constructor(mcp: McpService) {
    this.handle = toNodeHandler(
      requireMcpAuth(
        auth,
        (request, { sub, azp, scope }) => {
          // Better Auth sets the user (sub) and client (azp) on every token it issues.
          if (typeof sub !== "string" || typeof azp !== "string") {
            return new Response(null, { status: 401 });
          }
          return mcp.handler.fetch(request, {
            authInfo: {
              token: request.headers.get("authorization")?.split(" ")[1] ?? "",
              clientId: azp,
              scopes: typeof scope === "string" ? scope.split(" ") : [],
              extra: { userId: sub },
            },
          });
        },
        { resource: mcpResource },
      ),
    );
  }

  @All()
  serve(@Req() request: Request, @Res() response: Response): Promise<void> {
    return this.handle(request, response);
  }
}
