import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build as esbuild } from 'esbuild'
import { FRAMEWORK_KEYS } from '../../shared/packages-registry.js'
import config, { getPackageDirUrl, getPackageSrcDirUrl } from '../config/icons.config.js'
import { logInfo, syncDirectoryFiles } from '../pipeline/fs-utils.js'
import { readIconMetadataMap, resolveIconIr } from '../pipeline/icons-ir.js'

export function buildMcpCatalogDataSource(processedIcons, metadataByIcon) {
  const catalog = processedIcons.map((item) => {
    const meta = metadataByIcon[item.iconName] || {}
    return {
      name: item.iconName,
      title: meta.title || item.iconName,
      categories: meta.categories || [],
      tags: meta.tags || [],
      keywords: meta.keywords || [],
      svg: item.finalSvg,
      body: item.innerContent,
    }
  })

  return `export const CATALOG_DATA = ${JSON.stringify(catalog)}\n`
}

export function buildMcpConfigSource({
  serverInfo = {
    name: config.packages.entries.mcp.name,
    version: config.packages.defaults.version,
  },
  defaults = config.runtimeDefaults,
  svgDefaults = config.defaultSvgAttributes,
  frameworkFormats = FRAMEWORK_KEYS,
} = {}) {
  const resolvedSvgDefaults = {
    size: defaults.size,
    strokeWidth: defaults.strokeWidth,
    viewBox: defaults.viewBox,
    xmlns: svgDefaults.xmlns,
    fill: defaults.fill,
    strokeLinecap: defaults.strokeLinecap,
    strokeLinejoin: defaults.strokeLinejoin,
  }

  return [
    `export const SERVER_INFO = ${JSON.stringify(serverInfo)}`,
    `export const SVG_DEFAULTS = ${JSON.stringify(resolvedSvgDefaults)}`,
    `export const FRAMEWORK_FORMATS = ${JSON.stringify(frameworkFormats)}`,
    '',
  ].join('\n')
}

export async function generateMcpPackage(iconIr, { iconsDir = config.iconsDir } = {}) {
  const resolvedIr = await resolveIconIr(iconIr, { includeSvg: true })
  const metadataByIcon = await readIconMetadataMap(resolvedIr.iconNames, iconsDir)

  const pkgDirPath = fileURLToPath(getPackageDirUrl('mcp'))
  const srcDirPath = fileURLToPath(getPackageSrcDirUrl('mcp'))
  const generatedDirPath = path.join(srcDirPath, 'generated')
  const distDirPath = path.join(pkgDirPath, 'dist')

  await syncDirectoryFiles(generatedDirPath, [
    [
      'catalog-data.js',
      buildMcpCatalogDataSource(resolvedIr.processed, metadataByIcon),
    ],
    [
      'mcp-config.js',
      buildMcpConfigSource(),
    ],
  ])

  await esbuild({
    entryPoints: [
      path.join(srcDirPath, 'index.js'),
    ],
    outfile: path.join(distDirPath, 'index.js'),
    bundle: true,
    minify: true,
    platform: 'node',
    format: 'esm',
    target: 'node22',
  })

  logInfo(`MCP server built (${resolvedIr.iconNames.length} icons): ${path.relative(config.rootDir, distDirPath)}`)
}
