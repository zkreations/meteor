# Meteor Icons

## Source of truth & build pipeline

- **Edit `icons/` and `build/`, never generated files in `packages/`.** Generated package outputs (`packages/*/src/`, `packages/core/exports/`, `packages/core/icons/`) are gitignored and overwritten by `pnpm build` (no `.gitkeep` files are created).
- **`pnpm build` runs `build/index.js` and mutates `icons/` in-place.** `build/pipeline/icons-sync.js` normalizes every SVG via SVGO (`build/config/svgo.config.js`), enforces `defaultSvgAttributes` (`build/config/icons.config.js`), creates missing `<name>.json` draft metadata files (warning to fill `categories`, `tags`, `keywords`), and deletes orphan `.json` files. Use `pnpm build:check` to verify without mutating `icons/`.
- **Run `pnpm build` before `pnpm test`** on a fresh checkout or after changing `icons/` or `build/`—the test suites import and pack the generated package outputs.
- **Framework validation runs isolated in `test/frameworks/*`.** Run `pnpm test:fw --all` (or `pnpm test:fw <name>`) to verify each framework harness with frozen lockfiles, Vite/Astro consumer builds, and `tsc`/`vue-tsc`/`svelte-check`/`astro check`.
- **Package config lives in `build/config/icons.config.js` and metadata schema in `shared/icon-metadata-schema.js`.** Update package exports, peer dependencies, or default SVG attributes in `icons.config.js` and run `pnpm build` rather than editing `packages/*/package.json` by hand.

## Icon design rules

All icons target minimal SVG output on a `24×24` viewBox (`stroke="currentColor"`, `fill="none"`, `stroke-width="2"`, rounded caps/joins):

- **Allowed border radii:** `1`, `2`, `3`, `4`, `6`, `8` only.
- **Arrow lengths:** `5`, `6`, or `10` units horizontally/vertically; `3`, `4`, `5`, or `7` units diagonally.
- **Standard square:** `<rect width="18" height="18" x="3" y="3" rx="2"/>`.
- **Naming:** kebab-case in `icons/<name>.svg`.

## References

- Read [CONTRIBUTING.md](CONTRIBUTING.md) when preparing PRs, scoping icon submissions, or checking contribution guidelines.
