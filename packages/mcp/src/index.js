#!/usr/bin/env node
import path from 'node:path'
import process from 'node:process'
import readline from 'node:readline'
import { fileURLToPath } from 'node:url'
import { loadIconCatalog, SUPPORTED_GET_FORMATS } from './catalog.js'

const SERVER_INFO = {
  name: '@meteor-icons/mcp',
  version: '5.0.0',
}

const TOOL_DEFINITIONS = [
  {
    name: 'search_icons',
    description: 'Search Meteor Icons by relevance across name, title, tags, keywords, and categories.',
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
    },
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Search query (e.g. "alarm", "arrow right", "settings").',
        },
        category: {
          type: 'string',
          description: 'Optional category filter (e.g. "arrows", "devices").',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 50,
          default: 10,
          description: 'Maximum number of results to return (1-50).',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'get_icon',
    description: 'Retrieve a Meteor icon by exact kebab-case name in SVG, minimal SVG, CSS mask, or framework import format.',
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
    },
    inputSchema: {
      type: 'object',
      properties: {
        name: {
          type: 'string',
          description: 'Exact kebab-case icon name (e.g. "alarm-clock", "home").',
        },
        format: {
          type: 'string',
          enum: Array.from(SUPPORTED_GET_FORMATS),
          default: 'svg',
          description: 'Output format: svg, minimal, css-mask, astro, react, preact, vue, solid, or svelte.',
        },
      },
      required: ['name'],
    },
  },
  {
    name: 'list_categories',
    description: 'List all Meteor Icons categories with their icon counts.',
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
    },
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
]

export function createMcpHandler(catalog = loadIconCatalog()) {
  return function handleMessage(message) {
    if (!message || typeof message !== 'object' || message.jsonrpc !== '2.0') {
      return {
        jsonrpc: '2.0',
        id: message?.id ?? null,
        error: { code: -32600, message: 'Invalid Request' },
      }
    }

    const { id, method, params = {} } = message
    const isNotification = id === undefined || id === null

    if (method === 'notifications/initialized' || (typeof method === 'string' && method.startsWith('notifications/'))) {
      return null
    }

    if (method === 'initialize') {
      if (isNotification)
        return null

      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: params.protocolVersion || '2024-11-05',
          capabilities: {
            tools: {},
          },
          serverInfo: SERVER_INFO,
        },
      }
    }

    if (method === 'ping') {
      return isNotification
        ? null
        : { jsonrpc: '2.0', id, result: {} }
    }

    if (method === 'tools/list') {
      return isNotification
        ? null
        : {
            jsonrpc: '2.0',
            id,
            result: {
              tools: TOOL_DEFINITIONS,
            },
          }
    }

    if (method === 'tools/call') {
      if (isNotification)
        return null

      const toolName = params.name
      const args = params.arguments ?? {}

      try {
        let payload
        if (toolName === 'search_icons') {
          payload = catalog.searchIcons(args)
        }
        else if (toolName === 'get_icon') {
          payload = catalog.getIcon(args)
        }
        else if (toolName === 'list_categories') {
          payload = catalog.listCategories()
        }
        else {
          return {
            jsonrpc: '2.0',
            id,
            error: { code: -32601, message: `Unknown tool: ${String(toolName)}` },
          }
        }

        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify(payload, null, 2),
              },
            ],
          },
        }
      }
      catch (error) {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            isError: true,
            content: [
              {
                type: 'text',
                text: error instanceof Error
                  ? error.message
                  : String(error),
              },
            ],
          },
        }
      }
    }

    if (isNotification)
      return null

    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${String(method)}` },
    }
  }
}

export function startStdioServer(catalog = loadIconCatalog()) {
  const handleMessage = createMcpHandler(catalog)
  const rl = readline.createInterface({
    input: process.stdin,
    crlfDelay: Infinity,
  })

  rl.on('line', (line) => {
    const trimmed = line.trim()
    if (!trimmed)
      return

    let parsed
    try {
      parsed = JSON.parse(trimmed)
    }
    catch {
      process.stdout.write(`${JSON.stringify({
        jsonrpc: '2.0',
        id: null,
        error: { code: -32700, message: 'Parse error' },
      })}\n`)
      return
    }

    const response = handleMessage(parsed)
    if (response) {
      process.stdout.write(`${JSON.stringify(response)}\n`)
    }
  })

  return rl
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  startStdioServer()
}
