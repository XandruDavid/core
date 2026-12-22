# Bank import (design)

Status: decided and built 2026-12-22. N26 CSV is the first source; other banks follow.

## Pipeline

One import service in the API, used by a REST endpoint (web file drop) and an MCP tool (CSV text
attached in chat). Both take the target account and a `dryRun` flag; a dry run returns what would
be added, skipped and set by rules, without writing.

1. The file is read into rows keyed by its headers; a bank-specific format reads each as
   bank-neutral fields (date, amount, name, IBAN, reference, type).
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

- `imported_row` (json, not jsonb, so keys keep the file's order): the source row exactly as in the file, keyed by its headers, values
  identical to the file's (strings, double spaces and all). JSON so non-CSV sources fit too. The
  source of truth: re-reading it can redo the mapping and rules. Never changed.
- `import_id`: a hash of that row plus its occurrence in the file, unique per account.

The parser recognises a file's format by its headers, so no source column is needed.

## N26 mapping

- Date: Value Date (card payments often book a day later).
- Amount: `Amount (EUR)`, parsed from the decimal string to cents (exports mix `-20`, `-4.1`
  and `-10.99`).
- Payee: set by rules; otherwise the payee named exactly like Partner Name, created if needed.
- Notes: set by rules; otherwise Payment Reference.
- Original Amount/Currency/Exchange Rate stay in `imported_row`; the EUR amount is the amount.
- Types seen: Presentment, Presentment Refund, Direct Debit, Debit Transfer, Credit Transfer,
  Fee, MoneyBeam. No special handling per type; rules can match on it.

## Rules

- Run when rows are imported, and on past imports only through `apply_rules`; never on
  hand-made transactions.
- Conditions (case-insensitive): the row's name, IBAN, reference and bank type `is` /
  `contains`; `payee is`; min/max amount (signed cents). All set conditions must hold.
- Actions: set payee, set category, make a transfer to an account (with a category only when it
  leaves the budget; the importer creates both sides), set or append notes.
- Two stages: rules without a payee condition run first and may set the payee; rules with one see
  that payee (or the one named like the row) and may not set it.
- No order between rules: if matching rules set a field to different values, the field stays as
  if no rule set it, and the import (or apply) reports the conflict with the rule ids. Expected
  to happen often; an agent resolves it.
- `apply_rules` runs all rules over past imports as if imported now, optionally only rows one
  rule matches, with `dryRun` to preview. By default it only changes fields still as imported
  (payee named like the row, no category, reference as notes, not a transfer); `override`
  changes every field the rules set. Existing transfers keep their account; splits keep parts.
- Deleting a payee, category or account a rule refers to deletes the rule.
- In chat review, Claude suggests rules; it never creates one without confirmation.

## Build order

All done: imported columns, N26 format and dedupe, REST + MCP with dry run; rules with CRUD,
MCP tools, import and `apply_rules`; the web file drop with preview on the finance page.

Not built yet: a rules UI on the web (rules are managed over MCP and REST), matching a transfer's
existing other side when importing the second account, an import log.

Related ideas: [review page](review-page.md), [documents space](documents-space.md).
