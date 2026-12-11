import { spawn } from 'node:child_process'
import { resolve } from 'node:path'
import process from 'node:process'
import { describe, expect, it } from 'vitest'
import { loadIconCatalog } from '../../packages/mcp/src/catalog.js'
import { createMcpHandler } from '../../packages/mcp/src/index.js'

const WORKSPACE_ROOT = resolve(import.meta.dirname, '../..')
const MCP_ENTRY = resolve(WORKSPACE_ROOT, 'packages/mcp/src/index.js')

function sendStdioRequests(requests) {
  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn(process.execPath, [MCP_ENTRY], {
      cwd: WORKSPACE_ROOT,
      stdio: ['pipe', 'pipe', 'pipe'],
    })

    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString('utf8')
    })
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString('utf8')
    })
    child.on('error', rejectPromise)
    child.on('close', (code) => {
      if (code !== 0) {
        rejectPromise(new Error(`MCP process exited with ${code}: ${stderr}`))
        return
      }
      const responses = stdout
        .trim()
        .split(/\r?\n/)
        .filter(Boolean)
        .map(line => JSON.parse(line))
      resolvePromise(responses)
    })

    for (const req of requests) {
      child.stdin.write(`${JSON.stringify(req)}\n`)
    }
    child.stdin.end()
  })
}

describe('meteor-icons MCP server', () => {
  it('lists 3 read-only tools and handles search_icons, get_icon, and list_categories', () => {
    const handle = createMcpHandler(loadIconCatalog())

    const initRes = handle({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2024-11-05' },
    })
    expect(initRes.result.serverInfo.name).toBe('@meteor-icons/mcp')

    const listRes = handle({ jsonrpc: '2.0', id: 2, method: 'tools/list' })
    const toolNames = listRes.result.tools.map(t => t.name)
    expect(toolNames).toEqual(['search_icons', 'get_icon', 'list_categories'])
    for (const tool of listRes.result.tools) {
      expect(tool.annotations.readOnlyHint).toBe(true)
    }

    const searchRes = handle({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: {
        name: 'search_icons',
        arguments: { query: 'alarm', limit: 5 },
      },
    })
    const searchData = JSON.parse(searchRes.result.content[0].text)
    expect(searchData.icons.length).toBeGreaterThan(0)
    expect(searchData.icons[0].name).toContain('alarm')

    for (const [format, expectedFragment] of [
      ['svg', 'class="i i-alarm-clock"'],
      ['minimal', '<svg viewBox="0 0 24 24" class="i i-alarm-clock">'],
      ['css-mask', 'mask: url("data:image/svg+xml,'],
      ['react', 'import { AlarmClock } from \'@meteor-icons/react\''],
      ['react-native', 'import { AlarmClock } from \'@meteor-icons/react-native\''],
      ['angular', 'import { MeteorIcon, AlarmClock } from \'@meteor-icons/angular\''],
      ['vue', '<AlarmClock size="24" />'],
      ['astro', 'import { AlarmClock } from \'@meteor-icons/astro\''],
    ]) {
      const iconRes = handle({
        jsonrpc: '2.0',
        id: 4,
        method: 'tools/call',
        params: {
          name: 'get_icon',
          arguments: { name: 'alarm-clock', format },
        },
      })
      const iconData = JSON.parse(iconRes.result.content[0].text)
      expect(iconData.output).toContain(expectedFragment)
    }

    const categoriesRes = handle({
      jsonrpc: '2.0',
      id: 5,
      method: 'tools/call',
      params: { name: 'list_categories', arguments: {} },
    })
    const catData = JSON.parse(categoriesRes.result.content[0].text)
    expect(catData.totalIcons).toBeGreaterThan(400)
    expect(catData.categories.length).toBeGreaterThan(0)
  })

  it('rejects invalid ICON_NAME_RE inputs and unknown icons cleanly with isError', () => {
    const handle = createMcpHandler(loadIconCatalog())

    for (const badName of [
      '../etc/passwd',
      'BadName',
      'home/../../x',
      'unknown-icon-xyz',
    ]) {
      const res = handle({
        jsonrpc: '2.0',
        id: 10,
        method: 'tools/call',
        params: {
          name: 'get_icon',
          arguments: { name: badName },
        },
      })
      expect(res.result.isError).toBe(true)
      expect(res.result.content[0].text).toMatch(/Invalid icon name|Unknown icon/)
    }
  })

  it('communicates over real stdio JSON-RPC 2.0', async () => {
    const responses = await sendStdioRequests([
      {
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: { protocolVersion: '2024-11-05' },
      },
      { jsonrpc: '2.0', method: 'notifications/initialized' },
      {
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: {
          name: 'get_icon',
          arguments: { name: 'home', format: 'react' },
        },
      },
    ])

    expect(responses.length).toBe(2)
    expect(responses[0].id).toBe(1)
    expect(responses[1].id).toBe(2)
    const payload = JSON.parse(responses[1].result.content[0].text)
    expect(payload.output).toContain('import { Home } from \'@meteor-icons/react\'')
  })
})
