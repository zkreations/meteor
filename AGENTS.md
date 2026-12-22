# Meteor Icons

## Source of truth & generated files

- **Icons (`icons/*.svg`) are handcrafted by the maintainer.** Agent work targets `icons/*.json` metadata, `shared/`, `build/`, `docs/`, and `test/`.
- **Edit generator sources, then run `pnpm build`:**
  - `build/config/icons.config.js` generates `packages/*/package.json` (tracked in git) and defines `defaultSvgAttributes` and package exports.
  - `build/targets/readme-data.js` generates `packages/*/README.md` (tracked in git).
  - `packages/*/src/`, `packages/core/exports/`, and `packages/core/icons/` are gitignored outputs regenerated on every build.
- **`pnpm build` mutates `icons/` in-place.** `build/pipeline/icons-sync.js` normalizes SVGs via SVGO, creates draft `icons/<name>.json` files for new SVGs, and removes orphan `.json` files. Use `pnpm build:check` to validate `icons/`, metadata, manifests, and READMEs without modifying tracked sources.
- **`shared/` bridges `build/` and `docs/`.** `shared/icon-metadata-schema.js` validates `icons/*.json` (mirrored by the strict Zod schema in `docs/src/content.config.ts`), and `shared/svg-path-parser.js` is aliased as `@meteor-shared/*` in `docs/` and Vitest.
- **Docs CSS tokens** live in `docs/src/styles/theme.css` (imported by `docs/src/styles/global.css`).

## Build & verification

- **Run `pnpm build` before tests or docs commands** on a fresh checkout or after editing `icons/`, `shared/`, or `build/`—`test/`, `docs/`, and `test:pack` consume generated outputs from `packages/`. (For docs-only work, `node ./build/index.js --only=core,astro` suffices.)
- **`pnpm test` covers only root Vitest projects** (`icons`, `build`, `core-node`, `core-dom`, `docs`, `docs-dom`). Full CI validation also runs `pnpm lint`, `pnpm typecheck`, `pnpm test:pack`, `pnpm --filter @meteor-icons/docs check`, `pnpm docs:build`, and `pnpm test:fw --all`.
- **Framework harnesses in `test/frameworks/*` live outside `pnpm-workspace.yaml`.** `test/frameworks/run.js` installs each harness independently (`--ignore-workspace --frozen-lockfile`) and runs its Vite/Astro consumer build plus `tsc`/`vue-tsc`/`svelte-check`/`astro check`.

## Releases

- **Release Please (`release-please-config.json`) bumps all packages in lockstep from the root.** Use `docs:` or `chore(docs):` (not `feat(docs):`/`fix(docs):`) for docs-only changes to avoid triggering an npm release, and keep `extra-files` aligned with `packages/*/package.json` (checked by `test/build/sync-contracts.test.js`).

## References

- Read [CONTRIBUTING.md](CONTRIBUTING.md) when preparing PRs or updating repository setup and contributor guidelines.
