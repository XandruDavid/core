# Finance model and bank import (design)

Status: built 2026-12-22, replacing a first version with rules, payees and linked transfers. N26 CSV
is the first source; other banks follow.

## Model

One flat list of transactions, plus accounts and categories. Everything else (balances, charts,
reports) is computed from the list.

- **Account**: its balance is the sum of its transactions. `on_budget` is a label that can change at
  any time.
- **Category**: in a group whose kind is `spending`, `income` or `transfer`. The amount's sign can't
  tell these apart: a refund is positive spending.
- **Transaction**: account, date, amount in cents, payee (text), category, notes, `reviewed`. A split
  one has parts that carry the categories.
- **Transfer**: one transaction per account, both in the same transfer category, not linked. With
  every account imported, a transfer category adds up to about zero; if not, a side is missing.

## Import

One service behind the web file drop and the `import_transactions` MCP tool, with a `dryRun`. An
agent sends the file to a one-time link from `create_import_upload` instead of writing it out as an
argument. MCP's own file transfer needs the connector to be in Claude's public directory.

1. The headers identify the bank's format, which reads each row as date, amount, name, IBAN,
   reference and type.
2. `import_id` identifies the payment: a hash of those fields plus its occurrence in the file.
   Identical payments all import, overlapping exports add nothing twice, and renaming the bank account
   changes nothing. Changing how a format reads those fields changes the ids.
3. New rows are added unreviewed, with the bank's name as the payee and the reference as the notes.
   `imported_row` keeps the source row exactly as in the file, as JSON in the file's key order.

The importer doesn't care about balances: a starting balance is an ordinary transaction. Deleting an
imported transaction is allowed; importing the file again brings it back.

N26: the date is Value Date (card payments often book a day later) and the amount is `Amount (EUR)`.
The original amount, currency and rate stay in `imported_row`.

## Review instead of rules

Nothing categorises transactions automatically. A rule can't tell an iPhone from a monthly Apple
bill; Claude can, given how the user handled that name before.

`get_transactions_to_review` summarises unreviewed transactions in one entry per bank name, with the
past decisions for that name and their amounts; full transactions come only for the names asked for.
Claude suggests, the user agrees, and `update_transactions` saves whole groups by name with
`reviewed: true`. Names only ever match unreviewed transactions, and the change fails unless it
matches the expected count, so it can't touch more than Claude has seen or the user has confirmed.

In a real 17-month export, 399 of 529 names appear only once, but about 70% of recent rows have a name
seen before.

## Not built yet

An import log, and matching imports against transactions entered by hand.

Related ideas: [review page](review-page.md), [documents space](documents-space.md).
