import { BadRequestException, Injectable } from "@nestjs/common";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import {
  type McpTools,
  requireAccess,
  toolResult,
} from "../../mcp/mcp-tools.ts";
import { UploadService } from "../../uploads/upload.service.ts";
import { importResult, importTransactionsInput } from "./import.contract.ts";
import { ImportService } from "./import.service.ts";

@Injectable()
export class ImportTools implements McpTools {
  constructor(
    private readonly imports: ImportService,
    private readonly uploads: UploadService,
  ) {}

  register(server: McpServer, userId: string): void {
    server.registerTool(
      "create_import_upload",
      {
        description:
          "Creates a link to send a bank export to, so you don't have to write out its contents. Send the file unchanged with an HTTP PUT within an hour, for example `curl -sS -T export.csv '<url>'`, then pass the uploadId to import_transactions. The link takes one file.",
        outputSchema: z.object({ uploadId: z.string(), url: z.url() }),
        scopeChallenge: requireAccess("finance", "write"),
      },
      () => toolResult(this.uploads.create(userId)),
    );

    server.registerTool(
      "import_transactions",
      {
        description:
          "Imports a bank export into an account, such as an N26 CSV file the user has. Send the file with create_import_upload and pass its uploadId; the same upload works for a dryRun and the import after it. Rows imported before are skipped, so overlapping exports are safe. Use dryRun first to see how many rows would be added. Imported transactions need review; continue with get_transactions_to_review.",
        inputSchema: importTransactionsInput.omit({ file: true }).extend({
          uploadId: z.string().optional().describe("From create_import_upload"),
          file: z
            .string()
            .optional()
            .describe(
              "Instead of uploadId, only if you can't send HTTP requests: the whole file's contents, unchanged. Never split a file: identical payments in different parts would count as one.",
            ),
        }),
        outputSchema: importResult,
        annotations: { idempotentHint: true },
        scopeChallenge: requireAccess("finance", "write"),
      },
      async ({ uploadId, file, ...input }) => {
        const content = uploadId ? this.uploads.read(userId, uploadId) : file;
        if (!content) throw new BadRequestException("Pass an uploadId");
        return toolResult(
          await this.imports.import(userId, { ...input, file: content }),
        );
      },
    );
  }
}
