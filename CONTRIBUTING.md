# Contributing to Meteor Icons

Thanks for your interest in contributing! This document explains how to get involved, whether you want to submit a new icon, report a problem, or improve the codebase.

## Table of contents

- [Icon requests](#icon-requests)
- [Contributing icons](#contributing-icons)
- [Contributing code](#contributing-code)
- [Pull request guidelines](#pull-request-guidelines)

---

## Icon requests

Before opening a request, search the existing issues to see if someone has already asked for the same icon. If so, leave a 👍 on it instead of opening a duplicate.

When creating a new request, include:

- A clear description of what the icon represents
- Visual references (screenshots, links, or similar icons from other sets)
- Context on where or how it would be used

---

## Contributing icons

All icons in this project are designed at code level with a focus on producing the smallest possible SVG output. This is not just aesthetic — it is the core philosophy of the project. Please read this section carefully before submitting.

### Design principles

- **Minimal path data.** Every curve, line, and anchor point must justify its existence. Redundant commands, unnecessary precision, and bloated coordinates are not acceptable.
- **24×24 viewBox.** All icons use `viewBox="0 0 24 24"` with a default stroke width of `2`.
- **Stroke-based.** Icons use `stroke="currentColor"` with `fill="none"`. Avoid filled shapes unless the concept truly requires it.
- **Visual consistency.** Study the existing icons before drawing a new one. Rounded linecaps, rounded linejoins, and consistent weight are expected.
- **Original work only.** Do not submit icons copied from other icon sets, commercial assets, or any copyrighted material.

### Recommended tool

The [SVG Path Editor](https://yqnn.github.io/svg-path-editor/) is the primary tool used to design and refine the path data in this project. It gives you direct control over the SVG commands, which is essential for keeping the output clean.

### Submitting icons

- One pull request per icon or per closely related group (e.g. `arrow-up` and `arrow-down` belong together; `arrow-up` and `shopping-cart` do not).
- Include a screenshot of the icon in your PR description.
- The SVG file goes in the `icons/` directory, named in kebab-case (e.g. `my-icon.svg`).
- Run `pnpm build` after adding the file to normalize the SVG, create the draft `<name>.json` metadata, and regenerate all packages. Then populate `categories`, `tags`, and `keywords` in `icons/<name>.json` before running `pnpm test`.

---

## Contributing code

### Setup

Node.js >= 22.12.0 (>= 22.23.4 for `docs/`) and pnpm are required.

```sh
git clone https://github.com/zkreations/meteor.git
cd meteor
pnpm install
```

### Build

Generates all packages, manifests, and package READMEs from `icons/` via the unified `build/index.js` orchestrator:

```sh
pnpm build
```

Verify everything builds cleanly without mutating `icons/`:

```sh
pnpm build:check
```

### Development server

Runs the documentation site locally:

```sh
pnpm docs:dev
```

Verify Astro diagnostics and production docs build:

```sh
pnpm --filter @meteor-icons/docs check
pnpm docs:build
```

### Tests and checks

```sh
pnpm lint          # ESLint across repository
pnpm typecheck     # TypeScript check for core package
pnpm test          # Root Vitest projects (icons, build, core-node, core-dom, docs, docs-dom)
pnpm test:pack     # Verify packed npm tarballs and exports
pnpm test:fw --all # Isolated framework harnesses (react, preact, vue, solid, svelte, astro)
```

You can also target a single framework harness (for example, `pnpm test:fw vue`). Add `--reinstall` to reinstall its frozen lockfile or `--update-lockfile` when updating harness dependencies intentionally.

### How the generators work

The build pipeline is orchestrated by `build/index.js` (supporting `--check` and `--only=<targets>`). Do not modify generated files under `packages/*/src/`, `packages/core/exports/`, or `packages/core/icons/`. Edit sources in `icons/` or generators in `build/` instead and run `pnpm build`.

```
build/index.js                 Unified build orchestrator (--check, --only=...)
build/config/                  Configuration (icons.config.js, svgo.config.js)
build/pipeline/                SVG normalization/sync, pure IR loader, and framework emitter
build/targets/core/            Vanilla JS package, browser bundle, sprite, Blogger includable
build/targets/frameworks/      Astro, React, Preact, Vue 3, SolidJS, and Svelte 5 targets
build/targets/packages.js      Generates package.json for each package
build/targets/readme.js        Generates README.md for each package
```

Shared SVG domain utilities and the metadata schema live in `shared/`.

---

## Pull request guidelines

- **Scope your PR.** One concern per pull request. Mixed unrelated changes will be asked to be split.
- **Write descriptive commit messages.** Explain the intent, not just what changed.
- **Link the related issue** if one exists.
- **Target the `main` branch** unless told otherwise.
- **Do not include generated files selectively.** Either run the full build or omit generated files entirely and note it in the PR description.

---

If you have questions, open a [GitHub issue](https://github.com/zkreations/meteor/issues).
