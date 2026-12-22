// Builds made-up N26 CSV exports for tests.

const header = `"Booking Date","Value Date","Partner Name","Partner Iban",Type,"Payment Reference","Account Name","Amount (EUR)","Original Amount","Original Currency","Exchange Rate"`;

const quote = (value: string) => `"${value.replaceAll('"', '""')}"`;

// A row; amount as N26 writes it, e.g. "-10.99".
export function n26Row(row: {
  amount: string;
  date?: string;
  name?: string;
  iban?: string;
  type?: string;
  reference?: string;
}): string {
  const date = row.date ?? "2026-11-01";
  return [
    date,
    date,
    quote(row.name ?? ""),
    row.iban ?? "",
    quote(row.type ?? "Presentment"),
    quote(row.reference ?? ""),
    quote("Main Account"),
    row.amount,
    "",
    "",
    "",
  ].join(",");
}

export const n26File = (...rows: string[]) =>
  [header, ...rows].join("\n") + "\n";
