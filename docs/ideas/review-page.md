# Review page (idea)

Status: idea, not designed yet. Captured 2026-12-22 while planning the N26 CSV importer.

## What it is

One finance page that collects everything needing a human look after imports, so nothing slips
through between monthly check-ins. It isn't tied to a single import: it shows what's open now.

Things that land there:

- Uncategorised transactions (no rule matched, nobody categorised them).
- Large payments that nobody has reviewed or confirmed yet, even if a rule categorised them.
- New payees: partner names or IBANs seen for the first time.
- Conflicting rules: matching rules set the same field to different values, so it stays as if
  no rule set it. Imports and `apply_rules` report them today but don't store them, so the page
  needs a way to find them again (re-running the rules in dry-run mode would do). Expected to
  happen often; an agent over MCP usually resolves it.
- More to come ("a bit of everything").

## AI help

Enough MCP tools that Claude can work the same queue in chat: list what's open, suggest payees,
categories and rules, and apply them once confirmed. The web page and the MCP tools share one
backend model of "what needs review".

## Open questions

- What does "reviewed/confirmed" mean on a transaction: a flag, a timestamp, who confirmed it?
- What counts as a large payment: a fixed amount, relative to the category, or set per user?
- Does confirming a suggestion in review also offer to save a rule (see the importer's rules design)?
- Where product notes and PRDs live long term; this folder is a placeholder.
