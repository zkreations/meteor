# Meteor Icons Docs

Documentation site for [meteoricons.com](https://meteoricons.com/), built with Astro and Tailwind CSS.

## Requirements

- Node.js `>= 22.23.4`
- Root packages built first (`pnpm build` at the repository root), as the site reads `packages/core/exports/icons.json`, `icons/*.json`, and `@meteor-icons/astro`.

## Commands

Run from the repository root:

```sh
pnpm docs:dev                         # Start local dev server
pnpm --filter @meteor-icons/docs check # Run astro check
pnpm docs:build                       # Build production site to docs/dist/
pnpm docs:preview                     # Preview production build
```
