# Review page (idea)

Status: idea. The groundwork exists: each transaction has a `reviewed` flag, the transactions table
filters by it, and Claude reviews over MCP. See [the finance model](bank-import.md).

## What it is

One finance page that collects everything needing a human look, so nothing slips through between
monthly check-ins. It isn't tied to a single import: it shows what's open now.

Things that could land there:

- Unreviewed transactions, and uncategorised ones.
- Unusual amounts for that name, and large payments in general.
- Names seen for the first time.
- Transfer categories that don't add up to zero, so one side is missing.
- Possible duplicates.
- More to come ("a bit of everything").

## Open questions

- Can the user review on the web, or only through Claude? The table is read-only today.
- What counts as a large payment: a fixed amount, relative to the category, or set per user?
- Where product notes and PRDs live long term; this folder is a placeholder.
