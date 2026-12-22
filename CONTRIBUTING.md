# Contributing to Meteor Icons

This guide covers icon requests, icon submissions, and code contributions.

## Icon requests

Search existing issues before opening a new one, and react with 👍 if the icon was already requested.

When opening a new request, include:

- A short description of what the icon represents
- Visual references (screenshots, links, or similar icons)
- Where or how it would be used

## Contributing icons

Icons in this project are edited at the SVG path level to keep markup compact and consistent.

### Guidelines

- **Clean paths:** Avoid redundant commands and unnecessary decimal precision.
- **24×24 viewBox:** Use `viewBox="0 0 24 24"`, `stroke="currentColor"`, `fill="none"`, `stroke-width="2"`, rounded linecaps, and rounded linejoins.
- **Allowed elements and attributes:** Only `<path>`, `<circle>`, `<rect>`, and `<ellipse>` within `[0, 24]` bounds; no `id`, `style`, `transform`, or per-element color/`stroke-width`/`opacity` overrides.
- **Visual consistency:** Match the proportions of existing icons (border radii `1`, `2`, `3`, `4`, `6`, `8`; standard square `<rect width="18" height="18" x="3" y="3" rx="2"/>`).
- **Original work only:** Do not submit icons copied from other sets or copyrighted assets.

[SVG Path Editor](https://yqnn.github.io/svg-path-editor/) is helpful for inspecting and simplifying path commands directly.

### Submitting icons

- Keep each pull request focused on one icon or a closely related group (e.g. `arrow-up` and `arrow-down`).
- Include a screenshot of the icon in the PR description.
- Place the SVG in `icons/<name>.svg` using kebab-case.
- Run `pnpm build` to normalize the SVG, create the draft `icons/<name>.json`, and rebuild packages. Fill in `categories`, `tags`, and `keywords` in `icons/<name>.json`, then run `pnpm test`.

## Contributing code

### Setup

Requires pnpm and Node.js `>= 22.12.0` (`>= 22.23.4` for `docs/`).

```sh
git clone https://github.com/zkreations/meteor.git
cd meteor
pnpm install
```

### Build

Generate all packages, manifests, and package READMEs from `icons/`:

```sh
pnpm build
```

Verify the build without mutating `icons/`:

```sh
pnpm build:check
```

### Docs site

Run `pnpm build` first so `@meteor-icons/astro` and `packages/core/exports/icons.json` are generated:

```sh
pnpm docs:dev
pnpm --filter @meteor-icons/docs check
pnpm docs:build
```

### Tests and checks

Run `pnpm build` before running tests on a fresh checkout or after changing `icons/` or `build/`:

```sh
pnpm lint          # ESLint across repository
pnpm typecheck     # TypeScript check for core and figma packages
pnpm test          # Root Vitest projects (icons, build, core-node, core-dom, docs, docs-dom, mcp, figma)
pnpm test:pack     # Verify packed npm tarballs and exports
pnpm test:fw --all # Isolated framework harnesses (react, react-native, angular, preact, vue, solid, svelte, astro)
```

To run a single framework harness, use `pnpm test:fw <name>` (with `--reinstall` or `--update-lockfile` when needed).

### Generator layout

The build is orchestrated by `build/index.js` (`--check`, `--only=<targets>`). Edit sources in `icons/`, `shared/`, or `build/` instead of generated outputs under `packages/*/src/`, `packages/core/exports/`, `packages/core/icons/`, `packages/*/package.json`, or `packages/*/README.md`.

```
build/index.js                 Build orchestrator (--check, --only=...)
build/config/                  Configuration (icons.config.js, svgo.config.js)
build/pipeline/                SVG normalization/sync, IR loader, and framework emitter
build/targets/core/            Vanilla JS package, browser bundle, sprite, Blogger includable
build/targets/frameworks/      React, React Native, Angular, Preact, Vue 3, SolidJS, Svelte 5, and Astro targets
build/targets/figma.js         Generates offline Figma plugin bundle and manifest
build/targets/iconify.js       Generates Iconify JSON collection for core exports
build/targets/mcp.js           Generates bundled catalog and MCP stdio server
build/targets/packages.js      Generates package.json and LICENSE for each package
build/targets/readme.js        Generates README.md for each package (from readme-data.js)
```

Shared SVG path parsing and the metadata schema live in `shared/`.

## Pull request guidelines

- Keep one concern per pull request.
- Follow [Conventional Commits](https://www.conventionalcommits.org/): use `feat:` or `fix:` for releasable icon/package changes, and `docs:` or `chore(docs):` for docs-site-only changes.
- Create a dedicated branch from `main` for your changes, link the related issue if one exists, and open the pull request against `main` (do not push directly to `main`).
- Either include the full regenerated output or omit generated files and note it in the PR description.

If you have questions, open a [GitHub issue](https://github.com/zkreations/meteor/issues).
