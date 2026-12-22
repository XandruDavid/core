// A bank's export format: the headers that identify its files, and how a row (keyed by those
// headers) maps to a transaction. Throw an Error for a row that can't be mapped.
export interface ImportFormat {
  headers: readonly string[];
  map(row: Record<string, string>): MappedRow;
}

export interface MappedRow {
  date: string;
  // In cents; negative for money going out.
  amount: number;
  // The payee's name, found or created by exactly this name.
  payee: string | null;
  notes: string | null;
}

// "-10.99", "-4.1" or "1350" in cents, without going through floating point.
export function cents(value: string): number {
  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(value);
  if (!match) throw new Error(`"${value}" isn't an amount`);
  const [, sign, units = "", fraction = ""] = match;
  const amount = Number(units) * 100 + Number(fraction.padEnd(2, "0"));
  return sign ? -amount : amount;
}

export function isoDate(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error(`"${value}" isn't a date`);
  }
  return value;
}
