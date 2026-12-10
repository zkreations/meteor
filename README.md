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

## About

Meteor Icons is an open-source set of stroke icons built on a `24×24` grid (`stroke-width="2"`).

Each icon is written and refined directly at the SVG path level—simplifying coordinates, using native SVG commands like arcs where appropriate, and normalizing with SVGO—to keep the markup compact and readable.

![example](./assets/example.png)

On [meteoricons.com](https://meteoricons.com/), you can browse the catalog and inspect each icon's SVG path skeleton (anchor points, control handles, and commands).

The same SVG sources generate packages for vanilla JS, Astro, React, React Native, Angular, Preact, Vue, SolidJS, and Svelte.

## Packages

| Package | npm | Peer requirements |
| --- | --- | --- |
| [`packages/core`](./packages/core) | [`meteor-icons`](https://www.npmjs.com/package/meteor-icons) | Node.js `>= 22.12.0` (ESM/tooling) |
| [`packages/astro`](./packages/astro) | [`@meteor-icons/astro`](https://www.npmjs.com/package/@meteor-icons/astro) | `astro >= 4` |
| [`packages/figma`](./packages/figma) | Offline Figma / FigJam plugin & Community Library builder | `private` |
| [`packages/mcp`](./packages/mcp) | [`@meteor-icons/mcp`](https://www.npmjs.com/package/@meteor-icons/mcp) | Node.js `>= 22.12.0` (stdio MCP server) |
| [`packages/react`](./packages/react) | [`@meteor-icons/react`](https://www.npmjs.com/package/@meteor-icons/react) | `react >= 17` |
| [`packages/react-native`](./packages/react-native) | [`@meteor-icons/react-native`](https://www.npmjs.com/package/@meteor-icons/react-native) | `react >= 18`, `react-native-svg >= 13` |
| [`packages/angular`](./packages/angular) | [`@meteor-icons/angular`](https://www.npmjs.com/package/@meteor-icons/angular) | `@angular/core >= 19.0.0` |
| [`packages/preact`](./packages/preact) | [`@meteor-icons/preact`](https://www.npmjs.com/package/@meteor-icons/preact) | `preact >= 10` |
| [`packages/vue`](./packages/vue) | [`@meteor-icons/vue`](https://www.npmjs.com/package/@meteor-icons/vue) | `vue >= 3` |
| [`packages/solid`](./packages/solid) | [`@meteor-icons/solid`](https://www.npmjs.com/package/@meteor-icons/solid) | `solid-js >= 2`, `@solidjs/web >= 2` |
| [`packages/svelte`](./packages/svelte) | [`@meteor-icons/svelte`](https://www.npmjs.com/package/@meteor-icons/svelte) | `svelte >= 5` |

### Changes in v5

- Removed `@meteor-icons/hamlet` (`hamlet` remains available as an icon in all packages).
- Removed the `minimal` option/prop from `createIcons` and all framework components (style icons directly via CSS or use the SVG sprite instead).
- `createIcons({ icons })` requires an explicit `icons` map in ESM so unused icons can be tree-shaken.
- Updated baselines: `@meteor-icons/solid` targets Solid `>= 2`, `@meteor-icons/svelte` targets Svelte `>= 5` (`$props()` + `...rest`), and all packages declare `engines.node >= 22.12.0`.

## Repository structure

```
icons/          SVG source files and JSON metadata (one pair per icon)
packages/       Published npm packages
  core/         Vanilla JS, browser bundle, sprite, and raw SVGs
  astro/        Astro components
  react/        React components
  react-native/ React Native components
  angular/      Angular standalone component and icon data
  preact/       Preact components
  vue/          Vue 3 components
  solid/        SolidJS components
  svelte/       Svelte 5 components
  figma/        Offline Figma & FigJam plugin (private)
  mcp/          Model Context Protocol (MCP) server over stdio
build/          Build orchestrator (`index.js`) and generators
  config/       Package manifests and SVGO configuration
  pipeline/     SVG sync, IR loader, and framework emitter
  targets/      Core, framework, manifest, and README generators
shared/         Shared SVG path parser and metadata schema
test/           Unit, integrity, packaging, docs, and framework harnesses
docs/           Documentation site (meteoricons.com)
```

## Development

This repository uses [pnpm workspaces](https://pnpm.io/workspaces). Node.js `>= 22.12.0` (`>= 22.23.4` for `docs/`) is required.

Install dependencies and build all packages from `icons/`:

```sh
pnpm install
pnpm build
```

Verify SVG/metadata sync and rebuild without mutating `icons/`:

```sh
pnpm build:check
```

Run lint, typechecks, root tests, tarball verification, and isolated framework harnesses (run `pnpm build` first on a fresh checkout):

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm test:pack
pnpm test:fw --all
```

Run the documentation site locally or check/build it:

```sh
pnpm docs:dev
pnpm --filter @meteor-icons/docs check
pnpm docs:build
```

### Figma Plugin

Build the offline Figma & FigJam plugin (`packages/figma/dist/code.js` and `packages/figma/dist/ui.html`):

```sh
pnpm build:figma
```

In Figma Desktop, go to **Plugins → Development → Import plugin from manifest…** and select `packages/figma/manifest.json`. Use **Insert Icons** to browse and place icons with editable strokes, or **Build Community Library** to generate categorized Figma components for all icons.

## How the build works

1. `build/index.js` is the build orchestrator (supports `--check` and `--only=<targets>`).
2. `build/pipeline/icons-sync.js` reads every `.svg` file in `icons/`, normalizes and optimizes it with SVGO, synchronizes JSON metadata, and produces an in-memory IR alongside `packages/core/exports/icons.json`.
3. `build/targets/core/` emits normalized SVGs (`packages/core/icons/`), the vanilla JS ESM runtime, browser bundle, SVG sprite, Iconify JSON, and Blogger includable.
4. `build/targets/frameworks/` consumes the IR and writes framework components and `.d.ts` definitions under `packages/<framework>/src/`.
5. `build/targets/figma.js` and `build/targets/mcp.js` generate offline bundled catalogs and build `packages/figma/dist/` and `packages/mcp/dist/`.
6. `build/targets/packages.js` and `build/targets/readme.js` sync every `packages/*/package.json`, `LICENSE`, and `packages/*/README.md` from `build/config/icons.config.js` and `build/targets/readme-data.js`.

## Contributing

All icons are designed by [Daniel Abel](https://twitter.com/danieI_abel). Contributions are welcome — please read [CONTRIBUTING.md](./CONTRIBUTING.md) before opening a pull request.

You can also support the project by [buying a coffee](https://ko-fi.com/zkreations) ☕.

## License

MIT — see [LICENSE](./LICENSE) for details.
