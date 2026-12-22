import type { ImportedFields, ImportFormat } from "./import-format.ts";
import { n26 } from "./n26.ts";

const formats: ImportFormat[] = [n26];

// The format whose headers these are, in this order.
export function formatFor(
  headers: readonly string[],
): ImportFormat | undefined {
  return formats.find(
    (format) =>
      format.headers.length === headers.length &&
      format.headers.every((header, i) => header === headers[i]),
  );
}

// Reads a transaction's imported row with the format it came from, which its keys identify.
export function readImportedRow(row: Record<string, string>): ImportedFields {
  const format = formatFor(Object.keys(row));
  if (!format) throw new Error("The imported row's format is unknown");
  return format.read(row);
}
