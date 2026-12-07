# `@meteor-icons/mcp`

Lightweight, zero-dependency, read-only Model Context Protocol (MCP) server for Meteor Icons over `stdio`.

## Tools

- `search_icons({ query, category?, limit? })`: Relevance search across `name`, `title`, `tags`, `keywords`, and `categories`.
- `get_icon({ name, format? })`: Returns a validated icon in `svg`, `minimal`, `css-mask`, `astro`, `react`, `preact`, `vue`, `solid`, or `svelte` format.
- `list_categories()`: Lists all categories with icon counts.

## Usage (`stdio`)

```json
{
  "mcpServers": {
    "meteor-icons": {
      "command": "node",
      "args": ["./packages/mcp/src/index.js"]
    }
  }
}
```
