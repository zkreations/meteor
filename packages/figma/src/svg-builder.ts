import { SVG_DEFAULTS } from './generated/plugin-config.js'

export interface FigmaIconNode {
  tag: string
  attrs?: Record<string, string | number | boolean>
  children?: FigmaIconNode[]
}

export interface FigmaIconEntry {
  name: string
  title: string
  categories: string[]
  tags: string[]
  keywords: string[]
  nodes: FigmaIconNode[]
}

export interface SvgBuildOptions {
  size?: number
  strokeWidth?: number
  color?: string
}

export interface FilterOptions {
  query?: string
  category?: string
}

function escapeXmlAttr(value: string | number | boolean): string {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}

function serializeNode(node: FigmaIconNode): string {
  const attrs = Object.entries(node.attrs || {})
    .filter(([, value]) => value !== undefined && value !== null && value !== false)
    .map(([key, value]) => `${key}="${escapeXmlAttr(value)}"`)
    .join(' ')

  const openTag = attrs
    ? `<${node.tag} ${attrs}`
    : `<${node.tag}`
  if (!node.children || node.children.length === 0) {
    return `${openTag}/>`
  }

  return `${openTag}>${node.children.map(serializeNode).join('')}</${node.tag}>`
}

export function sanitizeHexColor(color?: string): string {
  if (!color) {
    return '#000000'
  }
  const trimmed = color.trim()
  if (/^#[0-9a-f]{3}$/i.test(trimmed) || /^#[0-9a-f]{6}$/i.test(trimmed)) {
    return trimmed
  }
  return '#000000'
}

export function buildIconSvg(
  nodes: FigmaIconNode[],
  { size = SVG_DEFAULTS.size, strokeWidth = SVG_DEFAULTS.strokeWidth, color = '#000000' }: SvgBuildOptions = {},
): string {
  const resolvedSize = Number.isFinite(size) && size > 0
    ? size
    : SVG_DEFAULTS.size
  const resolvedStroke = Number.isFinite(strokeWidth) && strokeWidth > 0
    ? strokeWidth
    : SVG_DEFAULTS.strokeWidth
  const resolvedColor = sanitizeHexColor(color)
  const inner = nodes.map(serializeNode).join('')

  return `<svg xmlns="${SVG_DEFAULTS.xmlns}" width="${resolvedSize}" height="${resolvedSize}" viewBox="${SVG_DEFAULTS.viewBox}" fill="${SVG_DEFAULTS.fill}" stroke="${resolvedColor}" stroke-width="${resolvedStroke}" stroke-linecap="${SVG_DEFAULTS.strokeLinecap}" stroke-linejoin="${SVG_DEFAULTS.strokeLinejoin}">${inner}</svg>`
}

function scoreMatch(entry: FigmaIconEntry, query: string): number {
  const name = entry.name.toLowerCase()
  const title = entry.title.toLowerCase()
  if (name === query)
    return 100
  if (name.startsWith(query))
    return 80
  if (name.includes(query))
    return 60
  if (title.includes(query))
    return 50
  if (entry.tags.some(tag => tag.toLowerCase().includes(query)))
    return 40
  if (entry.keywords.some(kw => kw.toLowerCase().includes(query)))
    return 30
  if (entry.categories.some(cat => cat.toLowerCase().includes(query)))
    return 20
  return 0
}

export function filterIcons(
  catalog: FigmaIconEntry[],
  { query = '', category = 'all' }: FilterOptions = {},
): FigmaIconEntry[] {
  const normalizedCategory = category.trim().toLowerCase()
  const normalizedQuery = query.trim().toLowerCase()

  const byCategory = normalizedCategory && normalizedCategory !== 'all'
    ? catalog.filter(entry => entry.categories.some(cat => cat.toLowerCase() === normalizedCategory))
    : catalog

  if (!normalizedQuery) {
    return byCategory
  }

  return byCategory
    .map(entry => ({
      entry,
      score: scoreMatch(entry, normalizedQuery),
    }))
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score || a.entry.name.localeCompare(b.entry.name))
    .map(item => item.entry)
}
