import { z } from "zod";
import { importConflict } from "../rules/rule.contract.ts";

// The import API's shapes, shared by the REST controller and the MCP tools.

export const importTransactionsInput = z.object({
  accountId: z.uuid().describe("The account the file was exported from"),
  file: z
    .string()
    .describe("The exported file's contents; supported: N26's CSV export"),
  dryRun: z
    .boolean()
    .optional()
    .describe("Reports what the import would do without changing anything"),
});
export type ImportTransactionsInput = z.infer<typeof importTransactionsInput>;

export const importResult = z.object({
  added: z.int().describe("Rows imported as new transactions"),
  skipped: z.int().describe("Rows imported before, so not added again"),
  conflicts: z
    .array(importConflict)
    .describe(
      "New rows where matching rules disagree on a field, which was left as if no rule set it",
    ),
});
export type ImportResult = z.infer<typeof importResult>;
