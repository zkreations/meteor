![cover](https://raw.githubusercontent.com/zkreations/meteor/main/packages/figma/assets/cover.png)

<p align="center">
  <a href="https://github.com/zkreations/meteor/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-teal" alt="License"></a>
</p>

<p align="center">
  <a href="https://meteoricons.com/"><strong>Browse at meteoricons.com →</strong></a>
</p>

## About

Offline Figma and FigJam plugin for inserting editable Meteor Icons and building the Figma Community Library.

## Features

- Fully offline (`networkAccess: none`) — bundled catalog with no external requests
- Inserts editable 24×24 stroke vector icons
- Auto-contrasts against dark/light containers and optionally matches selection styles
- Supports flattening paths and locking vector layers
- Includes a Community Library generator grouped by icon category

## Development & Usage

Build the plugin bundle (`dist/code.js` and `dist/ui.html`):

```sh
pnpm build:figma
```

In Figma Desktop, open **Plugins → Development → Import plugin from manifest…** and select `packages/figma/manifest.json`.

## Usage

### Menu Commands

Commands exposed in `manifest.json`:

| Command | Menu Label | Purpose |
| --- | --- | --- |
| `insert` | Insert Icons | Opens the searchable UI to configure size, stroke width, style matching, flatten, and lock options |
| `build-library` | Build Community Library | Generates categorized Figma components on a "Meteor Icons" page |

## Contributing

All icons are created by [Daniel Abel](https://twitter.com/danieI_abel), but contributions are welcome.

### Guidelines

- Ensure visual consistency across icons
- Keep SVG code clean and optimized
- Provide clear references when requesting new icons
- Contributions must be original work

## Support

For more information, see [CONTRIBUTING.md](https://github.com/zkreations/meteor/blob/main/CONTRIBUTING.md). You can also support the project by [buying a coffee](https://ko-fi.com/zkreations).

## License

Meteor Icons is licensed under the MIT License.
