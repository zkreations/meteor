import fs from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { build as esbuild } from 'esbuild'
import { resolveIconIr } from './emit-framework.js'
import {
  buildNamedExportsIndex,
  jsLiteral,
  mapConcurrent,
  resetDir,
  toPascalCase,
} from './framework-utils.js'

const ROOT_DIR = new URL('../..', import.meta.url)
const CORE_ESM_DIR = new URL('../../packages/core/src/esm/', import.meta.url)
const CORE_ESM_ICONS_DIR = new URL('../../packages/core/src/esm/icons/', import.meta.url)
const CORE_EXPORTS_DIR = new URL('../../packages/core/exports/', import.meta.url)

function buildIconModuleSource(nodes) {
  return `const iconNode = ${jsLiteral(nodes)}\n\nexport default iconNode\n`
}

function buildIconTypesSource() {
  return `import type { IconData } from '../create-icons.js'

declare const iconNode: IconData

export default iconNode
`
}

function buildIconsMapModuleSource(iconNames) {
  const imports = iconNames.map((iconName) => {
    const exportName = `${toPascalCase(iconName)}IconNode`
    return `import ${exportName} from './icons/${iconName}.js'`
  })

  const mapEntries = iconNames.map((iconName) => {
    const exportName = `${toPascalCase(iconName)}IconNode`
    return `  '${iconName}': ${exportName}`
  })

  return `${imports.join('\n')}\n\nexport const icons = {\n${mapEntries.join(',\n')}\n}\n`
}

function buildIconsMapTypesSource(iconNames) {
  const nameUnion = iconNames.map(name => `'${name}'`).join(' | ')

  return `import type { IconData } from './create-icons.js'

export type IconName = ${nameUnion}

export declare const icons: Record<IconName, IconData>
`
}

function buildCreateIconsSource() {
  return `const SVG_NS = 'http://www.w3.org/2000/svg'

const DEFAULT_ATTRS = {
  width: 24,
  height: 24,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  'stroke-width': 2,
  'stroke-linecap': 'round',
  'stroke-linejoin': 'round',
}

const PRESERVED_CAMEL_ATTRS = new Set(['viewBox', 'preserveAspectRatio'])

function normalizeAttrName(name) {
  if (name === 'className') {
    return 'class'
  }

  if (PRESERVED_CAMEL_ATTRS.has(name) || name.includes('-') || !/[A-Z]/.test(name)) {
    return name
  }

  return name.replace(/[A-Z]/g, ch => '-' + ch.toLowerCase())
}

function normalizeAttrs(attrs) {
  const normalized = {}

  for (const [key, value] of Object.entries(attrs || {})) {
    if (value !== undefined && value !== null && value !== false) {
      normalized[normalizeAttrName(key)] = value
    }
  }

  return normalized
}

function toKebabCase(value) {
  return String(value)
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/_/g, '-')
    .toLowerCase()
}

function getIconNodes(value) {
  if (Array.isArray(value)) {
    return value
  }

  if (value && Array.isArray(value.nodes)) {
    return value.nodes
  }

  return null
}

function normalizeIcons(input) {
  const normalized = {}

  for (const [name, iconData] of Object.entries(input || {})) {
    const nodes = getIconNodes(iconData)

    if (!nodes) {
      continue
    }

    const normalizedName = name.includes('-') ? name : toKebabCase(name)
    normalized[normalizedName] = nodes
  }

  return normalized
}

function createNode(node) {
  const element = document.createElementNS(SVG_NS, node.tag)

  for (const [attr, value] of Object.entries(node.attrs || {})) {
    element.setAttribute(attr, String(value))
  }

  for (const childNode of node.children || []) {
    element.appendChild(createNode(childNode))
  }

  return element
}

function createSvgElement(iconName, nodes, attrs, elementAttrs, minimal = false) {
  const svg = document.createElementNS(SVG_NS, 'svg')
  const baseAttrs = minimal ? { viewBox: '0 0 24 24' } : DEFAULT_ATTRS
  const normalizedAttrs = normalizeAttrs(attrs)
  const normalizedElementAttrs = normalizeAttrs(elementAttrs)
  const merged = { ...baseAttrs, ...normalizedAttrs, ...normalizedElementAttrs }
  const extraClassName = [normalizedAttrs.class, normalizedElementAttrs.class].filter(Boolean).join(' ')
  const className = extraClassName ? 'i i-' + iconName + ' ' + extraClassName : 'i i-' + iconName

  delete merged.class

  for (const [attr, value] of Object.entries(merged)) {
    svg.setAttribute(attr, String(value))
  }

  svg.setAttribute('class', className)

  for (const node of nodes) {
    svg.appendChild(createNode(node))
  }

  return svg
}

export function createIcons(options = {}) {
  const {
    icons: iconSet,
    nameAttr = 'data-i',
    attrs = {},
    minimal = false,
    root,
  } = options

  if (!iconSet || typeof iconSet !== 'object') {
    throw new Error('[meteor-icons] createIcons({ icons }) requires an \`icons\` map in ESM.')
  }

  const targetRoot = root ?? (typeof document !== 'undefined' ? document : null)
  if (!targetRoot) {
    return
  }

  const iconMap = normalizeIcons(iconSet)
  const nodes = targetRoot.querySelectorAll('[' + nameAttr + ']')

  for (const node of nodes) {
    const iconName = node.getAttribute(nameAttr)
    const iconNodes = iconMap[iconName]

    if (!iconNodes) {
      continue
    }

    let isMinimal = Boolean(minimal)
    const inheritedAttrs = {}

    for (const attr of Array.from(node.attributes)) {
      if (attr.name === 'data-i-minimal') {
        isMinimal = attr.value !== 'false'
        continue
      }
      if (attr.name !== nameAttr) {
        inheritedAttrs[attr.name] = attr.value
      }
    }

    const svg = createSvgElement(iconName, iconNodes, attrs, inheritedAttrs, isMinimal)
    node.replaceWith(svg)
  }
}
`
}

function buildCreateIconsTypesSource() {
  return `export type IconAttrs = Record<string, string | number | boolean>

export interface IconNode {
  tag: string
  attrs: IconAttrs
  children?: IconNode[]
}

export type IconData = IconNode[]

export type IconMap = Record<string, IconData | { nodes: IconData }>

export interface CreateIconsOptions {
  icons: IconMap
  nameAttr?: string
  attrs?: Record<string, string | number | boolean>
  minimal?: boolean
  root?: Document | Element
}

export declare function createIcons(options: CreateIconsOptions): void
`
}

function buildEsmIndexSource(iconNames) {
  const namedExports = buildNamedExportsIndex(iconNames, 'js').trimEnd()

  return `export { createIcons } from './create-icons.js'
export { icons } from './icons.js'

${namedExports}
`
}

function buildEsmIndexTypesSource(iconNames) {
  const namedExports = buildNamedExportsIndex(iconNames, 'js').trimEnd()

  return `export { createIcons } from './create-icons.js'
export type {
  CreateIconsOptions,
  IconAttrs,
  IconData,
  IconMap,
  IconNode,
} from './create-icons.js'
export { icons } from './icons.js'
export type { IconName } from './icons.js'

${namedExports}
`
}

async function buildBrowserBundleSource() {
  const esmDir = fileURLToPath(CORE_ESM_DIR)
  const result = await esbuild({
    stdin: {
      contents: `import { createIcons as createEsmIcons } from './create-icons.js'
import { icons } from './icons.js'

function createIcons(options = {}) {
  return createEsmIcons({ icons, ...options })
}

if (typeof globalThis !== 'undefined') {
  globalThis.meteorIcons = { createIcons, icons }
}
`,
      resolveDir: esmDir,
      loader: 'js',
    },
    bundle: true,
    minify: true,
    format: 'iife',
    write: false,
    platform: 'browser',
    target: ['es2020'],
  })

  return result.outputFiles[0].text
}

export async function generateCoreVanilla(iconIr) {
  const { iconMap, iconNames } = await resolveIconIr(iconIr)

  await fs.mkdir(CORE_ESM_DIR, { recursive: true })
  await fs.mkdir(CORE_EXPORTS_DIR, { recursive: true })
  await resetDir(CORE_ESM_ICONS_DIR)

  const sharedIconTypes = buildIconTypesSource()

  await Promise.all([
    fs.writeFile(new URL('./create-icons.js', CORE_ESM_DIR), buildCreateIconsSource(), 'utf8'),
    fs.writeFile(new URL('./create-icons.d.ts', CORE_ESM_DIR), buildCreateIconsTypesSource(), 'utf8'),
    fs.writeFile(new URL('./icons.js', CORE_ESM_DIR), buildIconsMapModuleSource(iconNames), 'utf8'),
    fs.writeFile(new URL('./icons.d.ts', CORE_ESM_DIR), buildIconsMapTypesSource(iconNames), 'utf8'),
    fs.writeFile(new URL('./index.js', CORE_ESM_DIR), buildEsmIndexSource(iconNames), 'utf8'),
    fs.writeFile(new URL('./index.d.ts', CORE_ESM_DIR), buildEsmIndexTypesSource(iconNames), 'utf8'),
    mapConcurrent(iconNames, 48, async (iconName) => {
      const nodes = iconMap[iconName]?.nodes || []
      await Promise.all([
        fs.writeFile(new URL(`./${iconName}.js`, CORE_ESM_ICONS_DIR), buildIconModuleSource(nodes), 'utf8'),
        fs.writeFile(new URL(`./${iconName}.d.ts`, CORE_ESM_ICONS_DIR), sharedIconTypes, 'utf8'),
      ])
    }),
  ])

  const browserBundle = await buildBrowserBundleSource()
  await fs.writeFile(new URL('./icons.js', CORE_EXPORTS_DIR), browserBundle, 'utf8')

  const rootPath = fileURLToPath(ROOT_DIR)
  console.warn(`Vanilla core package generated (${iconNames.length} icons) at ${rootPath}`)
}
