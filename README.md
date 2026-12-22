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

The same SVG sources generate packages for vanilla JS, Astro, React, React Native, Angular, Preact, Vue, SolidJS, and Svelte, plus an MCP server and an offline Figma plugin.

## Packages

| Package | Description / Requirements |
| --- | --- |
| [`core`](./packages/core) | [`meteor-icons`](https://www.npmjs.com/package/meteor-icons) - Node.js ≥ 22.12 |
| [`astro`](./packages/astro) | [`@meteor-icons/astro`](https://www.npmjs.com/package/@meteor-icons/astro) - Astro ≥ 4 |
| [`react`](./packages/react) | [`@meteor-icons/react`](https://www.npmjs.com/package/@meteor-icons/react) - React ≥ 17 |
| [`react-native`](./packages/react-native) | [`@meteor-icons/react-native`](https://www.npmjs.com/package/@meteor-icons/react-native) - React ≥ 18 - react-native-svg ≥ 13 |
| [`angular`](./packages/angular) | [`@meteor-icons/angular`](https://www.npmjs.com/package/@meteor-icons/angular) - Angular ≥ 19 |
| [`preact`](./packages/preact) | [`@meteor-icons/preact`](https://www.npmjs.com/package/@meteor-icons/preact) - Preact ≥ 10 |
| [`vue`](./packages/vue) | [`@meteor-icons/vue`](https://www.npmjs.com/package/@meteor-icons/vue) - Vue ≥ 3 |
| [`solid`](./packages/solid) | [`@meteor-icons/solid`](https://www.npmjs.com/package/@meteor-icons/solid) - Solid ≥ 2 |
| [`svelte`](./packages/svelte) | [`@meteor-icons/svelte`](https://www.npmjs.com/package/@meteor-icons/svelte) - Svelte ≥ 5 |
| [`mcp`](./packages/mcp) | [`@meteor-icons/mcp`](https://www.npmjs.com/package/@meteor-icons/mcp) - Node.js ≥ 22.12 |
| [`figma`](./packages/figma) | Private - Figma / FigJam plugin & library builder |

## Development

Requires pnpm and Node.js `>= 22.12.0` (`>= 22.23.4` for `docs/`).

```sh
pnpm install
pnpm build
pnpm test
```

See [CONTRIBUTING.md](./CONTRIBUTING.md) for the repository layout, build pipeline, docs site, linting, and framework tests. For the offline Figma plugin, see [`packages/figma/README.md`](./packages/figma/README.md).

## Contributing

All icons are designed by [Daniel Abel](https://x.com/itsdanidev). Contributions are welcome — please read [CONTRIBUTING.md](./CONTRIBUTING.md) before opening a pull request.

You can also support the project by [buying a coffee](https://ko-fi.com/zkreations) ☕.

## License

MIT — see [LICENSE](./LICENSE) for details.
