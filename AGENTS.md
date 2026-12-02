# Meteor Icons

## Source of truth & build pipeline

- **Edit `icons/` and `build/`, never generated files in `packages/`.** Package outputs (`packages/*/src/*`, `packages/core/exports/*`, `packages/core/icons/*`, `packages/hamlet/index.js`, `packages/hamlet/lib/*`) are gitignored and overwritten by `pnpm build`.
- **`pnpm build` mutates `icons/` in-place.** `prebuild` (`build/generate-svg.js`) normalizes every SVG via SVGO (`build/svgo.config.js`), enforces `defaultSvgAttributes` (`build/icons.config.js`), creates missing `<name>.json` metadata files, and deletes orphan `.json` files.
- **Run `pnpm build` before `pnpm test`** on a fresh checkout or after changing `icons/` or `build/`—the test suites import the generated package outputs.
- **Package config lives in `build/icons.config.js`.** Update package exports, peer dependencies, or default SVG attributes there and run `pnpm build` rather than editing `packages/*/package.json` by hand.

## Icon design rules

All icons target minimal SVG output on a `24×24` viewBox (`stroke="currentColor"`, `fill="none"`, `stroke-width="2"`, rounded caps/joins):

- **Allowed border radii:** `1`, `2`, `3`, `4`, `6`, `8` only.
- **Arrow lengths:** `5`, `6`, or `10` units horizontally/vertically; `3`, `4`, `5`, or `7` units diagonally.
- **Standard square:** `<rect width="18" height="18" x="3" y="3" rx="2"/>`.
- **Naming:** kebab-case in `icons/<name>.svg`.

## References

- Read [CONTRIBUTING.md](CONTRIBUTING.md) when preparing PRs, scoping icon submissions, or checking contribution guidelines.
