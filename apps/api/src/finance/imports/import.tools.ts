import { Injectable } from "@nestjs/common";
import type { McpServer } from "@modelcontextprotocol/server";
import {
  type McpTools,
  requireAccess,
  toolResult,
} from "../../mcp/mcp-tools.ts";
import { importResult, importTransactionsInput } from "./import.contract.ts";
import { ImportService } from "./import.service.ts";

@Injectable()
export class ImportTools implements McpTools {
  constructor(private readonly imports: ImportService) {}

  register(server: McpServer, userId: string): void {
    server.registerTool(
      "import_transactions",
      {
        description:
          "Imports a bank export into an account, such as an N26 CSV file the user attached. Pass the file's contents unchanged. Rows imported before are skipped, so overlapping exports are safe. Use dryRun first to see how many rows would be added. Imported transactions need review; get_transactions_to_review returns them.",
        inputSchema: importTransactionsInput,
        outputSchema: importResult,
        annotations: { idempotentHint: true },
        scopeChallenge: requireAccess("finance", "write"),
      },
      async (input) => toolResult(await this.imports.import(userId, input)),
    );
  }
}
