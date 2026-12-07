import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  buildIconSvg,
  filterIcons,
  sanitizeHexColor,
} from '../../packages/figma/src/svg-builder.ts'

const WORKSPACE_ROOT = resolve(import.meta.dirname, '../..')
const FIGMA_DIR = resolve(WORKSPACE_ROOT, 'packages/figma')

describe('figma plugin', () => {
  it('builds parameterized SVGs preserving editable strokes', () => {
    const svg = buildIconSvg(
      [
        {
          tag: 'path',
          attrs: { d: 'M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z' },
        },
        {
          tag: 'circle',
          attrs: { cx: 12, cy: 12, r: 2 },
        },
      ],
      { size: 32, strokeWidth: 1.5, color: '#ff5500' },
    )

    expect(svg).toContain('width="32"')
    expect(svg).toContain('height="32"')
    expect(svg).toContain('stroke="#ff5500"')
    expect(svg).toContain('stroke-width="1.5"')
    expect(svg).toContain('fill="none"')
    expect(svg).toContain('<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>')
    expect(svg).toContain('<circle cx="12" cy="12" r="2"/>')
  })

  it('sanitizes invalid colors safely and falls back to #000000', () => {
    expect(sanitizeHexColor('#abc')).toBe('#abc')
    expect(sanitizeHexColor('#112233')).toBe('#112233')
    expect(sanitizeHexColor('red" onclick="alert(1)')).toBe('#000000')
    expect(sanitizeHexColor('')).toBe('#000000')
  })

  it('filters and ranks icons by name, category, tags, and keywords', () => {
    const catalog = [
      {
        name: 'alarm-clock',
        title: 'Alarm Clock',
        categories: ['devices', 'time'],
        tags: ['watch'],
        keywords: ['wake'],
        nodes: [],
      },
      {
        name: 'clock',
        title: 'Clock',
        categories: ['time'],
        tags: ['hour'],
        keywords: [],
        nodes: [],
      },
      {
        name: 'home',
        title: 'Home',
        categories: ['ui'],
        tags: ['house'],
        keywords: ['clock'],
        nodes: [],
      },
    ]

    expect(filterIcons(catalog, { query: 'clock' }).map(item => item.name)).toEqual([
      'clock',
      'alarm-clock',
      'home',
    ])
    expect(filterIcons(catalog, { query: 'clock', category: 'devices' }).map(item => item.name)).toEqual([
      'alarm-clock',
    ])
    expect(filterIcons(catalog, { category: 'ui' }).map(item => item.name)).toEqual(['home'])
  })

  it('ships an offline manifest.json and builds dist/code.js + dist/ui.html', () => {
    const manifest = JSON.parse(readFileSync(resolve(FIGMA_DIR, 'manifest.json'), 'utf8'))
    expect(manifest.id).toBe('1711755320552716375')
    expect(manifest.api).toBe('1.0.0')
    expect(manifest.main).toBe('dist/code.js')
    expect(manifest.ui).toBe('dist/ui.html')
    expect(manifest.documentAccess).toBe('dynamic-page')
    expect(manifest.networkAccess).toEqual({
      allowedDomains: ['none'],
    })
    expect(manifest.menu.map(item => item.command)).toEqual(['insert', 'build-library'])

    const codeJsPath = resolve(FIGMA_DIR, 'dist/code.js')
    const uiHtmlPath = resolve(FIGMA_DIR, 'dist/ui.html')
    expect(existsSync(codeJsPath)).toBe(true)
    expect(existsSync(uiHtmlPath)).toBe(true)

    const codeJs = readFileSync(codeJsPath, 'utf8')
    const uiHtml = readFileSync(uiHtmlPath, 'utf8')
    expect(codeJs.length).toBeGreaterThan(1000)
    expect(uiHtml).toContain('<!doctype html>')
    expect(uiHtml).toContain('alarm-clock')
    expect(uiHtml).toContain('--meteor-brand')
  })
})
