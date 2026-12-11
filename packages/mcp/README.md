![cover](https://raw.githubusercontent.com/zkreations/meteor/main/packages/mcp/assets/cover.png)

<p align="center">
  <a href="https://github.com/zkreations/meteor/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-teal" alt="License"></a>
  <a href="https://www.npmjs.com/package/@meteor-icons/mcp"><img src="https://img.shields.io/npm/v/@meteor-icons/mcp" alt="Version"></a>
  <a href="https://www.npmjs.com/package/@meteor-icons/mcp"><img src="https://img.shields.io/npm/dt/@meteor-icons/mcp" alt="Total Downloads"></a>
  <a href="https://www.npmjs.com/package/@meteor-icons/mcp"><img src="https://img.shields.io/github/release-date/zkreations/meteor" alt="Last Release"></a>
</p>

<p align="center">
  <a href="https://meteoricons.com/"><strong>Browse at meteoricons.com →</strong></a>
</p>

## About

Read-only Model Context Protocol (MCP) server for searching and retrieving Meteor Icons over stdio.

## Features

- Zero-dependency, offline bundled catalog ready for `npx`
- Read-only JSON-RPC 2.0 server over `stdio`
- Relevance search across names, titles, tags, keywords, and categories
- Supports raw SVG, minimal SVG, CSS mask, and all 8 framework formats

## Installation

```sh
npx -y @meteor-icons/mcp
```

## Usage

### Tools

Available read-only MCP tools:

- `search_icons({ query, category?, limit? })`: Relevance search across `name`, `title`, `tags`, `keywords`, and `categories`.
- `get_icon({ name, format? })`: Returns a validated icon in `svg`, `minimal`, `css-mask`, `react`, `vue`, `svelte`, `angular`, `astro`, `preact`, `solid`, `react-native` format.
- `list_categories()`: Lists all categories with icon counts.

### Client Configuration (`stdio`)

Register the server in any MCP-compatible client:

```json
{
  "mcpServers": {
    "meteor-icons": {
      "command": "npx",
      "args": ["-y", "@meteor-icons/mcp"]
    }
  }
}
```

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
