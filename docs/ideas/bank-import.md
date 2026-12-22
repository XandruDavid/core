# Bank import (design)

Status: decided 2026-12-22; step 1 built. N26 CSV is the first source; other banks follow.

## Pipeline

One import service in the API, used by a REST endpoint (web file drop) and an MCP tool (CSV text
attached in chat). Both take the target account and a `dryRun` flag; a dry run returns what would
be added, skipped and set by rules, without writing.

1. The file is read into rows keyed by its headers; a bank-specific format maps each to a transaction.
2. Each row gets a fingerprint: a hash of the raw row plus its occurrence number, so identical
   rows in one file (real exports have them) all import. Unique per account.
3. Rows whose fingerprint already exists in the account are skipped, so overlapping exports are
   safe to re-import.
4. Rules run on the new rows only, then the rows are inserted.

The importer doesn't care about balances: opening balances and reconciliations are ordinary
transactions created elsewhere. No fuzzy matching against hand-entered transactions for now.
Deleting an imported transaction is allowed; re-importing the file brings it back.

## Imported data on the transaction

Two nullable columns; everything else maps onto the existing ones (date, amount, payee, notes,
category, transfer).

- `imported_row` (jsonb): the source row exactly as in the file, keyed by its headers, values
  identical to the file's (strings, double spaces and all). JSON so non-CSV sources fit too. The
  source of truth: re-reading it can redo the mapping and rules. Never changed.
- `import_id`: a hash of that row plus its occurrence in the file, unique per account.

The parser recognises a file's format by its headers, so no source column is needed.

## N26 mapping

- Date: Value Date (card payments often book a day later).
- Amount: `Amount (EUR)`, parsed from the decimal string to cents (exports mix `-20`, `-4.1`
  and `-10.99`).
- Payee: set by rules; otherwise a payee named exactly after Partner Name.
- Notes: prefilled from Payment Reference.
- Original Amount/Currency/Exchange Rate stay in `imported_row`; the EUR amount is the amount.
- Types seen: Presentment, Presentment Refund, Direct Debit, Debit Transfer, Credit Transfer,
  Fee, MoneyBeam. No special handling per type; rules can match on it.

## Rules

- Run only when rows are imported; never on hand-made transactions and never silently on
  history.
- Conditions (case-insensitive): imported payee name, IBAN, reference and bank type `is` /
  `contains`; `payee is`; optional min/max amount.
- Actions: set payee, set category, make a transfer to an account (with a category when it leaves
  the budget), set or append notes.
- Payee actions run first, so category rules can match the payee they set.
- No order between rules: if matching rules set a field to different values, the field is left
  empty and the row goes to review. That's expected to happen often; an agent resolves it.
- Saving or changing a rule previews its matches on past transactions; the user chooses to fill
  empty fields, also override, or leave history alone.
- In chat review, Claude suggests rules; it never creates one without confirmation.

## Build order

1. Imported columns, N26 parser, fingerprint dedupe, REST + MCP with dry run. (Done.)
2. Rules: entity, CRUD and MCP tools, applying on import, preview and apply to past rows.
3. Web file drop with preview.

Related ideas: [review page](review-page.md), [documents space](documents-space.md).
