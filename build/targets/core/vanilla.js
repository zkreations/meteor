import fs from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { build as esbuild } from 'esbuild'
import config from '../../config/icons.config.js'
import { logInfo, mapConcurrent, resetDir } from '../../pipeline/fs-utils.js'
import { resolveIconIr } from '../../pipeline/icons-ir.js'
import { buildNamedExportsIndex, jsLiteral, toPascalCase } from '../../pipeline/svg-utils.js'

const RUNTIME_VANILLA_URL = new URL('./runtime-vanilla.js', import.meta.url)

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

function formatDefaultAttrsBlock() {
  const { size, viewBox, fill, color, strokeWidth, strokeLinecap, strokeLinejoin } = config.runtimeDefaults
  const attrsObject = {
    'width': size,
    'height': size,
    viewBox,
    fill,
    'stroke': color,
    'stroke-width': strokeWidth,
    'stroke-linecap': strokeLinecap,
    'stroke-linejoin': strokeLinejoin,
  }
  const lines = Object.entries(attrsObject).map(([key, val]) => {
    const keyLiteral = key.includes('-')
      ? `'${key}'`
      : key
    const valLiteral = typeof val === 'string'
      ? `'${val}'`
      : String(val)
    return `  ${keyLiteral}: ${valLiteral},`
  })
  return `const DEFAULT_ATTRS = {\n${lines.join('\n')}\n}`
}

async function buildCreateIconsSource() {
  const template = await fs.readFile(RUNTIME_VANILLA_URL, 'utf8')
  const markerPattern = /\/\* __DEFAULT_ATTRS_START__ \*\/[\s\S]*?\/\* __DEFAULT_ATTRS_END__ \*\//
  if (!markerPattern.test(template)) {
    throw new Error('Missing DEFAULT_ATTRS markers in runtime-vanilla.js')
  }
  return template.replace(markerPattern, formatDefaultAttrsBlock())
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
  const esmDir = fileURLToPath(config.coreEsmDirUrl)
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

  await fs.mkdir(config.coreEsmDirUrl, { recursive: true })
  await fs.mkdir(config.coreExportsDirUrl, { recursive: true })
  await resetDir(config.coreEsmIconsDirUrl)

  const sharedIconTypes = buildIconTypesSource()
  const createIconsSource = await buildCreateIconsSource()

  await Promise.all([
    fs.writeFile(new URL('./create-icons.js', config.coreEsmDirUrl), createIconsSource, 'utf8'),
    fs.writeFile(new URL('./create-icons.d.ts', config.coreEsmDirUrl), buildCreateIconsTypesSource(), 'utf8'),
    fs.writeFile(new URL('./icons.js', config.coreEsmDirUrl), buildIconsMapModuleSource(iconNames), 'utf8'),
    fs.writeFile(new URL('./icons.d.ts', config.coreEsmDirUrl), buildIconsMapTypesSource(iconNames), 'utf8'),
    fs.writeFile(new URL('./index.js', config.coreEsmDirUrl), buildEsmIndexSource(iconNames), 'utf8'),
    fs.writeFile(new URL('./index.d.ts', config.coreEsmDirUrl), buildEsmIndexTypesSource(iconNames), 'utf8'),
    mapConcurrent(iconNames, config.concurrency.write, async (iconName) => {
      const nodes = iconMap[iconName]?.nodes || []
      await Promise.all([
        fs.writeFile(new URL(`./${iconName}.js`, config.coreEsmIconsDirUrl), buildIconModuleSource(nodes), 'utf8'),
        fs.writeFile(new URL(`./${iconName}.d.ts`, config.coreEsmIconsDirUrl), sharedIconTypes, 'utf8'),
      ])
    }),
  ])

  const browserBundle = await buildBrowserBundleSource()
  await fs.writeFile(new URL(`./${config.jsFilename}`, config.coreExportsDirUrl), browserBundle, 'utf8')

  logInfo(`Vanilla core package generated (${iconNames.length} icons)`)
}
