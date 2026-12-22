// A bank's export format: the headers that identify its files, and how a row (keyed by those
// headers) reads as bank-neutral fields. Throw an Error for a row that can't be read.
export interface ImportFormat {
  headers: readonly string[];
  read(row: Record<string, string>): ImportedFields;
}

// What the importer and rules know about a row, whichever bank it came from. Text fields are as
// the bank gives them, null when empty.
export interface ImportedFields {
  date: string;
  // In cents; negative for money going out.
  amount: number;
  // The other party's name and IBAN.
  name: string | null;
  iban: string | null;
  // The payment reference the sender wrote.
  reference: string | null;
  // The bank's kind of transaction, such as N26's "Presentment" for card payments.
  type: string | null;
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
