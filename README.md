![cover](./assets/cover.png)

<p align="center">
  <a href="https://github.com/zkreations/meteor/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-teal" alt="License"></a>
  <a href="https://www.npmjs.com/package/meteor-icons"><img src="https://img.shields.io/npm/v/meteor-icons" alt="Version"></a>
  <a href="https://www.npmjs.com/package/meteor-icons"><img src="https://img.shields.io/npm/dt/meteor-icons" alt="Total Downloads"></a>
  <a href="https://www.npmjs.com/package/meteor-icons"><img src="https://img.shields.io/github/release-date/zkreations/meteor" alt="Last Release"></a>
  <a href="https://app.netlify.com/projects/meteoricons/deploys"><img src="https://api.netlify.com/api/v1/badges/ccb6b0e6-ec0d-4023-832f-03aeb044470f/deploy-status" alt="Netlify Status"></a>
</p>

<p align="center">
  <a href="https://meteoricons.com/"><strong>Browse icons at meteoricons.com →</strong></a>
</p>

---

## The problem with other icon libraries

Most icon sets are generated. An SVG tool exports a shape, an optimizer runs over it, and the result ships — clean enough, but not clean. Automated optimization has a hard ceiling: it can remove obvious redundancy, but it cannot reason about what a path is trying to draw.

The result is icon files that carry invisible weight: control points that could be anchor points, arcs expressed as Bézier curves, coordinates with six decimal places, path segments that could be a single straight line. No visual difference. Real overhead.

![example](./assets/example.png)

## Meteor takes a different approach

Every icon in this set is authored by hand at path level. That means looking at the SVG commands directly — not at the rendered shape — and asking whether each command is the best way to draw it. Sometimes an arc replaces four curves. Sometimes a coordinate simplifies to a round number. Sometimes two paths collapse into one.

The result is SVG code that could not be made smaller without changing what it draws.

**You can see this for yourself.** The [documentation site](https://meteoricons.com/) visualizes the skeleton of each icon — every anchor point, control handle, and path segment — so the structural decisions are visible, not just claimed.

## What this means in practice

- **Smaller bundle size.** Less path data means less to parse, transfer, and render. In an icon-heavy UI, this compounds.
- **Cleaner diffs.** Human-authored paths don't shift on every regeneration. The SVG source is stable.
- **Readable source.** The coordinates are intentional, not arbitrary floating-point artifacts. You can read a path and understand what it's doing.
- **Framework-ready.** Packages for Astro, React, Preact, Vue, SolidJS, and Svelte are generated from the same optimized source. The optimization carries through to every target.

## Packages

| Package | npm | Peer requirements |
| --- | --- | --- |
| [`packages/core`](./packages/core) | [`meteor-icons`](https://www.npmjs.com/package/meteor-icons) | Node.js `>= 22.12.0` (ESM/tooling) |
| [`packages/astro`](./packages/astro) | [`@meteor-icons/astro`](https://www.npmjs.com/package/@meteor-icons/astro) | `astro >= 4` |
| [`packages/react`](./packages/react) | [`@meteor-icons/react`](https://www.npmjs.com/package/@meteor-icons/react) | `react >= 17` |
| [`packages/preact`](./packages/preact) | [`@meteor-icons/preact`](https://www.npmjs.com/package/@meteor-icons/preact) | `preact >= 10` |
| [`packages/vue`](./packages/vue) | [`@meteor-icons/vue`](https://www.npmjs.com/package/@meteor-icons/vue) | `vue >= 3` |
| [`packages/solid`](./packages/solid) | [`@meteor-icons/solid`](https://www.npmjs.com/package/@meteor-icons/solid) | `solid-js >= 2`, `@solidjs/web >= 2` |
| [`packages/svelte`](./packages/svelte) | [`@meteor-icons/svelte`](https://www.npmjs.com/package/@meteor-icons/svelte) | `svelte >= 5` |

### Highlights in v5

- **Removed `@meteor-icons/hamlet`:** the standalone wrapper package was retired; `hamlet` remains available as a standard icon across all remaining packages.
- **Tree-shakeable `meteor-icons` ESM:** `createIcons({ icons })` requires explicit icon imports in ESM (and supports `minimal: true`).
- **Modern framework baselines:** `@meteor-icons/solid` targets Solid `>= 2`, `@meteor-icons/svelte` targets Svelte `>= 5` (`$props()` + `...rest`), and all packages declare `engines.node >= 22.12.0`.

## Repository structure

```
icons/          SVG source files and JSON metadata (one pair per icon)
packages/       Published npm packages
  core/         Vanilla JS, browser bundle, sprite, and raw SVGs
  astro/        Astro components
  react/        React components
  preact/       Preact components
  vue/          Vue 3 components
  solid/        SolidJS components
  svelte/       Svelte 5 components
build/          Unified build orchestrator (`index.js`) and generators
  core/         Shared utilities and metadata schema
test/           Unit, integrity, packaging, docs, and isolated framework harnesses
docs/           Documentation site (meteoricons.com)
```

## Development

This repository uses [pnpm workspaces](https://pnpm.io/workspaces). Node.js `>= 22.12.0` is required.

Install dependencies:

```sh
pnpm install
```

Build all packages from the SVG sources (runs `build/index.js`):

```sh
pnpm build
```

Verify SVG/metadata sync and rebuild without mutating `icons/`:

```sh
pnpm build:check
```

Run lint, typechecks, root tests, and isolated framework harnesses:

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm test:fw --all
```

Run the documentation site locally or check/build it:

```sh
pnpm docs:dev
pnpm --filter @meteor-icons/docs check
pnpm docs:build
```

## How the build works

1. `build/index.js` is the single build orchestrator (supports `--check` and `--only=<targets>`).
2. `generate-svg.js` reads every `.svg` file in `icons/`, normalizes and optimizes it with SVGO, synchronizes JSON metadata, and produces an in-memory IR alongside `packages/core/exports/icons.json`.
3. `generate-core.js` emits the vanilla JS ESM runtime, browser bundle, SVG sprite, and Blogger includable.
4. Each `generate-<framework>.js` consumes the IR and writes framework components and `.d.ts` definitions under `packages/<framework>/src/`.
5. `generate-packages.js` and `generate-readme.js` sync every `packages/*/package.json` and `packages/*/README.md` from `build/icons.config.js` and `build/core/create-readme.js`.

## Contributing

All icons are designed by [Daniel Abel](https://twitter.com/danieI_abel). Contributions are welcome, but this project has a high bar for what ships: if a path can be shorter without changing the shape, it should be. Please read [CONTRIBUTING.md](./CONTRIBUTING.md) before submitting.

You can also support the project by [buying a coffee](https://ko-fi.com/zkreations) ☕.

## License

MIT — see [LICENSE](./LICENSE) for details.
