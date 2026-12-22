# Documents space (idea)

Status: idea, not designed yet. Captured 2026-12-22 while planning the N26 CSV importer.

## What it is

A place where the user keeps every file they've imported (bank CSVs now, other banks and formats
later). The original files stay in the system, so their data can always be imported again: after
deleting transactions, after the import mapping changes, or to rebuild an account.

## Why it matters for imports

- Deleting an imported transaction is allowed; re-importing the file brings it back, and the
  stored file makes that possible without hunting for the original download.
- Each transaction already keeps its raw source row as JSON; the stored file is the full source
  next to it.

## Open questions

- Storage: Postgres, or object storage (Railway volume, S3-compatible bucket)?
- Do imports link to the stored file, and does deleting a file do anything to its transactions?
- Other documents beyond imports (receipts, contracts, statements)?
