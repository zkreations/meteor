import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CATALOG } from '../../packages/figma/src/generated/icons-catalog.js'
import { PLUGIN_META, SVG_DEFAULTS } from '../../packages/figma/src/generated/plugin-config.js'
import {
  applyMatchedStyle,
  extractSelectionStyle,
  resolveContainerContrastColor,
} from '../../packages/figma/src/style-matcher.ts'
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
    expect(codeJs).toContain(PLUGIN_META.iconPrefix)
    expect(uiHtml).toContain('<!doctype html>')
    expect(uiHtml).toContain(`placeholder="Search ${CATALOG.length} icons"`)
    expect(uiHtml).toContain(PLUGIN_META.name)
    expect(uiHtml).toContain(`value="${SVG_DEFAULTS.size}"`)
    expect(uiHtml).toContain(`value="${SVG_DEFAULTS.strokeWidth}"`)
    expect(uiHtml).toContain('alarm-clock')
    expect(uiHtml).toContain('role="tablist"')
    expect(uiHtml).toContain('id="category-trigger"')
    expect(uiHtml).toContain('id="category-menu"')
    expect(uiHtml).toContain('role="listbox"')
    expect(uiHtml).not.toContain('id="color-hex"')
    expect(uiHtml).not.toContain('id="color"')
    expect(uiHtml).toContain('role="switch"')
    expect(uiHtml).toContain('id="opt-match-selection"')
    expect(uiHtml).toContain('data-info-toggle="tip-match"')
    expect(uiHtml).toContain('data-info-toggle="tip-flatten"')
    expect(uiHtml).toContain('data-info-toggle="tip-lock"')
    expect(uiHtml).toContain('id="opt-flatten"')
    expect(uiHtml).toContain('id="opt-lock"')
    expect(uiHtml).toContain('id="resize-handle"')
    expect(uiHtml).toContain('auto-fill')
    expect(uiHtml).toContain('https://meteoricons.com/')
    expect(uiHtml).toContain('--brand')
    expect(uiHtml).not.toContain('--meteor-surface-hover')

    const css = readFileSync(resolve(FIGMA_DIR, 'src/ui.css'), 'utf8')
    const cssWithoutTokenBlocks = css
      .replace(/:root\s*\{[^}]*\}/g, '')
      .replace(/:root\.figma-dark\s*\{[^}]*\}/g, '')
    expect(cssWithoutTokenBlocks).not.toMatch(/#[0-9a-f]{3,8}\b/i)
    expect(cssWithoutTokenBlocks).not.toMatch(/\b(?:rgb|hsl|oklch)a?\(/i)
  })

  it('extracts and applies selection fill, stroke, strokeWeight, and effects safely', () => {
    const blueStroke = {
      type: 'SOLID',
      color: { r: 0, g: 0.4, b: 1 },
    }
    const shadow = { type: 'DROP_SHADOW', visible: true }
    const selectedFrame = {
      fills: [],
      strokes: [],
      effects: [shadow],
      children: [
        {
          fills: [],
          strokes: [blueStroke],
          strokeWeight: 2,
        },
      ],
    }

    const style = extractSelectionStyle(selectedFrame)
    expect(style).toEqual({
      strokes: [blueStroke],
      strokeWeight: 2,
      fills: null,
      effects: [shadow],
    })

    const targetFrame = {
      fills: [],
      effects: [],
      children: [
        {
          fills: [],
          strokes: [
            {
              type: 'SOLID',
              color: { r: 0, g: 0, b: 0 },
            },
          ],
          strokeWeight: 1.5,
        },
      ],
    }

    applyMatchedStyle(targetFrame, style)
    expect(targetFrame.effects).toEqual([shadow])
    expect(targetFrame.children[0].strokes).toEqual([blueStroke])
    expect(targetFrame.children[0].strokeWeight).toBe(2)

    const solidSelection = {
      fills: [
        {
          type: 'SOLID',
          color: { r: 1, g: 0, b: 0 },
        },
      ],
      strokes: Symbol('mixed'),
      strokeWeight: Symbol('mixed'),
      effects: [],
    }
    const solidStyle = extractSelectionStyle(solidSelection)
    expect(solidStyle.strokes).toBeNull()
    expect(solidStyle.strokeWeight).toBeNull()
    expect(solidStyle.fills).toEqual([
      {
        type: 'SOLID',
        color: { r: 1, g: 0, b: 0 },
      },
    ])

    const strokeTarget = {
      fills: [],
      effects: [],
      children: [
        {
          fills: [],
          strokes: [
            {
              type: 'SOLID',
              color: { r: 0, g: 0, b: 0 },
            },
          ],
          strokeWeight: 2,
        },
      ],
    }
    applyMatchedStyle(strokeTarget, solidStyle)
    expect(strokeTarget.children[0].strokes).toEqual([
      {
        type: 'SOLID',
        color: { r: 1, g: 0, b: 0 },
      },
    ])
  })

  it('resolves high-contrast icon color from container fill without reading PAGE canvas', () => {
    const darkCard = {
      type: 'FRAME',
      fills: [
        {
          type: 'SOLID',
          color: { r: 0.08, g: 0.1, b: 0.14 },
        },
      ],
    }
    const lightCard = {
      type: 'FRAME',
      fills: [
        {
          type: 'SOLID',
          color: { r: 0.96, g: 0.96, b: 0.97 },
        },
      ],
    }
    const nestedChild = {
      type: 'VECTOR',
      fills: [],
      parent: darkCard,
    }
    const pageOnlyParent = {
      type: 'VECTOR',
      fills: [],
      parent: {
        type: 'PAGE',
        fills: [
          {
            type: 'SOLID',
            color: { r: 0.1, g: 0.1, b: 0.1 },
          },
        ],
      },
    }

    expect(resolveContainerContrastColor(darkCard)).toBe('#ffffff')
    expect(resolveContainerContrastColor(lightCard)).toBe('#000000')
    expect(resolveContainerContrastColor(nestedChild)).toBe('#ffffff')
    expect(resolveContainerContrastColor(pageOnlyParent)).toBe('#000000')
    expect(resolveContainerContrastColor(null)).toBe('#000000')

    expect(extractSelectionStyle(darkCard).fills).toBeNull()
  })
})
