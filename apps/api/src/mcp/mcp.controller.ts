import { All, Controller, Req, Res } from "@nestjs/common";
import { requireMcpAuth } from "@better-auth/mcp";
import { AllowAnonymous } from "@thallesp/nestjs-better-auth";
import { toNodeHandler } from "better-auth/node";
import type { Request, Response } from "express";
import { auth, mcpResource } from "../auth/auth.js";
import { mcpHandler } from "./mcp-server.js";

// The session-cookie guard is skipped: MCP clients send a bearer access token,
// which requireMcpAuth verifies (answering 401 with the discovery challenge otherwise).
@AllowAnonymous()
@Controller("mcp")
export class McpController {
  private readonly handle = toNodeHandler(
    requireMcpAuth(
      auth,
      (request, { sub, azp, scope }) =>
        mcpHandler.fetch(request, {
          authInfo: {
            token: request.headers.get("authorization")?.split(" ")[1] ?? "",
            clientId: String(azp),
            scopes: typeof scope === "string" ? scope.split(" ") : [],
            extra: { userId: sub },
          },
        }),
      { resource: mcpResource },
    ),
  );

  @All()
  serve(@Req() request: Request, @Res() response: Response): Promise<void> {
    return this.handle(request, response);
  }
}
