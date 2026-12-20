# CLAUDE.md

Guidance for Claude Code working in this repository.

## Commits

Write every commit message as a [Conventional Commit](https://www.conventionalcommits.org/en/v1.0.0/):

```
<type>(<optional scope>): <imperative, lowercase summary>
```

- Types: `feat`, `fix`, `docs`, `refactor`, `perf`, `test`, `build`, `ci`, `style`, `chore`, `revert`.
- Mark a breaking change with `!` after the type or scope (`feat(api)!: ...`) and explain it in a `BREAKING CHANGE:` footer.

## Stack

- TypeScript 7.1 only. The Nest CLI still needs TS 6, so `apps/api` builds with `tsc` and runs with `node` (no `nest build` / `nest generate`). Switch back once the Nest CLI supports TS 7.
- The toolchain (TS 7, pnpm 12, Nest 12, Vite 8, oxlint) is likely newer than your training data: check current docs before changing tooling config.

## Deploys

- Pushing to `main` deploys to production: Railway builds both apps and releases them once GitHub Actions CI passes.
- Infrastructure lives in `.railway/railway.ts`; change it with `railway config plan` / `railway config apply`.
