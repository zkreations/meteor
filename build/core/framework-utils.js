import fs from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const DEFAULT_ICONS_JSON = new URL('../../packages/core/exports/icons.json', import.meta.url)

const JSX_ATTR_MAP = {
  'class': 'className',
  'stroke-width': 'strokeWidth',
  'stroke-linecap': 'strokeLinecap',
  'stroke-linejoin': 'strokeLinejoin',
  'fill-rule': 'fillRule',
  'clip-rule': 'clipRule',
}

export function isDirectRun(importMetaUrl, argv = process.argv) {
  if (!argv[1]) {
    return false
  }
  return path.resolve(argv[1]) === path.resolve(fileURLToPath(importMetaUrl))
}

export function toPascalCase(value) {
  return value
    .split('-')
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join('')
}

export async function mapConcurrent(items, limit, worker) {
  const results = Array.from({ length: items.length })
  let cursor = 0

  async function runWorker() {
    while (cursor < items.length) {
      const idx = cursor++
      results[idx] = await worker(items[idx], idx)
    }
  }

  const workerCount = Math.min(limit, items.length)
  await Promise.all(Array.from({ length: workerCount }, runWorker))
  return results
}

export async function resetDir(dirUrl) {
  await fs.rm(dirUrl, { recursive: true, force: true })
  await fs.mkdir(dirUrl, { recursive: true })
  await fs.writeFile(new URL('./.gitkeep', dirUrl), '')
}

export async function readIconMap(iconsJsonUrl = DEFAULT_ICONS_JSON) {
  const raw = await fs.readFile(iconsJsonUrl, 'utf8')
  return JSON.parse(raw)
}

export function getSortedIconNames(icons) {
  return Object.keys(icons).sort((a, b) => a.localeCompare(b))
}

export function createIconIrFromMap(iconMap) {
  const iconNames = getSortedIconNames(iconMap)
  return {
    iconMap,
    iconNames,
    processed: iconNames.map((iconName) => {
      const nodes = iconMap[iconName]?.nodes || []
      return {
        iconName,
        pascalName: toPascalCase(iconName),
        nodes,
        innerContent: nodes.map(node => nodeToMarkup(node, { selfClosing: true })).join(''),
      }
    }),
  }
}

export function jsLiteral(value) {
  if (typeof value === 'string') {
    return JSON.stringify(value)
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }

  if (Array.isArray(value)) {
    return `[${value.map(jsLiteral).join(', ')}]`
  }

  if (value && typeof value === 'object') {
    const entries = Object.entries(value)
      .map(([key, nested]) => `${JSON.stringify(key)}: ${jsLiteral(nested)}`)
      .join(', ')

    return `{ ${entries} }`
  }

  return 'null'
}

export function escapeXmlAttr(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
}

export function nodeToMarkup(node, options = {}) {
  const { selfClosing = false } = options
  const attrs = Object.entries(node.attrs || {})
    .map(([key, value]) => `${key}="${escapeXmlAttr(value)}"`)
    .join(' ')

  const openTag = attrs.length
    ? `<${node.tag} ${attrs}`
    : `<${node.tag}`

  if (!node.children || node.children.length === 0) {
    return selfClosing
      ? `${openTag}/>`
      : `${openTag}></${node.tag}>`
  }

  const children = node.children.map(child => nodeToMarkup(child, options)).join('')
  return `${openTag}>${children}</${node.tag}>`
}

export function normalizeJsxAttrName(name) {
  if (JSX_ATTR_MAP[name]) {
    return JSX_ATTR_MAP[name]
  }
  if (name.includes('-')) {
    return name.replace(/-([a-z])/g, (_, ch) => ch.toUpperCase())
  }
  return name
}

export function normalizeJsxNodes(nodes) {
  return nodes.map((node) => {
    const attrs = Object.fromEntries(
      Object.entries(node.attrs || {}).map(([key, value]) => [
        normalizeJsxAttrName(key),
        value,
      ]),
    )
    return {
      tag: node.tag,
      attrs,
      ...(node.children?.length
        ? {
            children: normalizeJsxNodes(node.children),
          }
        : {}),
    }
  })
}

export function buildNamedExportsIndex(iconNames, extension) {
  const exports = iconNames.map((name) => {
    const componentName = toPascalCase(name)
    return `export { default as ${componentName} } from './icons/${name}.${extension}'`
  })

  return `${exports.join('\n')}\n`
}
