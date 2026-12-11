import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { GET as getIconsCatalog } from '../../docs/src/pages/api/icons-catalog.json.ts'
import { GET as getLlmsTxt } from '../../docs/src/pages/llms.txt.ts'

const WORKSPACE_ROOT = resolve(import.meta.dirname, '../..')
const ICONS_DIR = resolve(WORKSPACE_ROOT, 'icons')

vi.mock('astro:content', () => ({
  getCollection: vi.fn(async () => {
    const files = readdirSync(ICONS_DIR)
      .filter(file => file.endsWith('.json'))
      .sort()

    return files.map(file => ({
      data: JSON.parse(readFileSync(resolve(ICONS_DIR, file), 'utf8')),
    }))
  }),
}))

describe('docs /llms.txt and /api/icons-catalog.json', () => {
  const expectedCount = readdirSync(ICONS_DIR).filter(file => file.endsWith('.svg')).length

  it('serves /llms.txt with text/plain, active package names, and /api/icons-catalog.json pointer', async () => {
    const response = await getLlmsTxt()
    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Type')).toContain('text/plain')

    const text = await response.text()
    expect(text).toContain('/api/icons-catalog.json')
    expect(text).toContain('meteor-icons')
    for (const fw of [
      'astro',
      'react',
      'react-native',
      'angular',
      'preact',
      'vue',
      'solid',
      'svelte',
      'mcp',
    ]) {
      expect(text).toContain(`@meteor-icons/${fw}`)
    }
    expect(text).toContain(`${expectedCount} hand-crafted SVG icons`)

    const nonEmptyLines = text.split('\n').filter(line => line.trim().length > 0)
    expect(nonEmptyLines[0]).toMatch(/^# /)
    expect(nonEmptyLines[1]).toMatch(/^> /)

    const firstH2Index = nonEmptyLines.findIndex(line => line.startsWith('## '))
    expect(firstH2Index).toBeGreaterThan(1)
    for (const line of nonEmptyLines.slice(firstH2Index)) {
      if (line.startsWith('- ')) {
        expect(line).toMatch(/^- \[[^\]]+\]\(https?:\/\/[^)]+\): .+/)
      }
    }
  })

  it('serves /api/icons-catalog.json with all icons, body markup, and positive byte sizes', async () => {
    const response = await getIconsCatalog()
    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Type')).toContain('application/json')

    const payload = await response.json()
    expect(payload.total).toBe(expectedCount)
    expect(payload.icons.length).toBe(expectedCount)

    for (const icon of payload.icons) {
      expect(typeof icon.name).toBe('string')
      expect(typeof icon.title).toBe('string')
      expect(Array.isArray(icon.categories)).toBe(true)
      expect(Array.isArray(icon.tags)).toBe(true)
      expect(Array.isArray(icon.keywords)).toBe(true)
      expect(icon.bytes).toBeGreaterThan(0)
      expect(icon.body.length).toBeGreaterThan(0)
      expect(icon.svg).toContain('<svg')
    }
  })
})
