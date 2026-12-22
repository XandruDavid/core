import { cents, type ImportFormat, isoDate } from "./import-format.ts";

// N26's CSV export. Foreign-currency card payments also carry the original amount, currency and
// rate; those stay in the imported row, and the EUR amount is the transaction's.
export const n26: ImportFormat = {
  headers: [
    "Booking Date",
    "Value Date",
    "Partner Name",
    "Partner Iban",
    "Type",
    "Payment Reference",
    "Account Name",
    "Amount (EUR)",
    "Original Amount",
    "Original Currency",
    "Exchange Rate",
  ],
  read: (row) => ({
    // When the money moved; card payments often book a day later.
    date: isoDate(row["Value Date"] ?? ""),
    amount: cents(row["Amount (EUR)"] ?? ""),
    name: row["Partner Name"] || null,
    iban: row["Partner Iban"] || null,
    reference: row["Payment Reference"] || null,
    type: row["Type"] || null,
  }),
};
