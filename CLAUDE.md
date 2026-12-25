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

- Bun is the package manager and runtime. `apps/api` runs from its TypeScript source with `bun` (no build step); `tsc` only typechecks.
- Package bins (`tsc`, `vite`, `oxlint`…) start with `#!/usr/bin/env node`, so scripts run them with `bun --bun` to keep them off Node.
- TypeScript 7.1 only. The Nest CLI still needs TS 6, so don't use `nest generate`; reconsider once the Nest CLI supports TS 7.
- `auth:generate` runs on Node: Bun's transpiler rewrites `new Date()` in function source, so on Bun the Better Auth generator drops `.defaultNow()` from the schema.
- The toolchain (TS 7, Bun 1.5, Nest 12, Vite 8, oxlint) is likely newer than your training data: check current docs before changing tooling config.

## UI

- Styling comes from the design system: shadcn on Base UI, in its Rhea style with Mist colours. Pages and components with state or logic have next to no styling of their own; their `className`s only lay things out (`flex`, `gap-4`, `w-full`, `text-right`).
- Use a shadcn component and its built-in variants first. If they don't cover it, add a component to `apps/web/src/components/` that does only the styling (props in, markup out, no data or logic) and use that.
- `apps/web/src/components/ui/` is shadcn's code; add to it with `bunx --bun shadcn@latest add <component>` in `apps/web`.
- To change how shadcn's components look, start with the theme in `apps/web/src/index.css`: it can redefine Tailwind's shadows, outlines and radii as well as the colours. Edit a component's file only when the theme can't do it, since updating it then means merging by hand.
- The look is compact and light: 13px text, little padding, and hardly any bold. Its sizes and weights are in the theme.
- The look is flat: no borders or shadows on containers. Only what floats over the page (menus, dialogs, hover cards) has a shadow.
- Colours, the charts' too, are theme variables with a light and a dark value, never raw values in components.

## Deploys

- Pushing to `main` deploys to production: Railway builds both apps and releases them once GitHub Actions CI passes.
- Infrastructure lives in `.railway/railway.ts`; change it with `railway config plan` / `railway config apply`.
