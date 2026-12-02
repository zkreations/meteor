import fs from 'node:fs/promises'
import path from 'node:path'
import config from '../config/icons.config.js'
import { compareAscii } from './fs-utils.js'
import { processAllIcons } from './icons-sync.js'
import { nodeToMarkup, toPascalCase } from './svg-utils.js'

const DEFAULT_ICONS_JSON = path.join(config.outputDir, config.jsonFilename)

export function getSortedIconNames(icons) {
  return Object.keys(icons).sort(compareAscii)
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

export async function readIconMap(iconsJsonPath = DEFAULT_ICONS_JSON) {
  const raw = await fs.readFile(iconsJsonPath, 'utf8')
  return JSON.parse(raw)
}

function buildIrFromProcessed(processed) {
  const sorted = [...processed].sort((a, b) => compareAscii(a.iconName, b.iconName))
  const iconNames = sorted.map(item => item.iconName)
  const iconMap = Object.fromEntries(sorted.map(item => [
    item.iconName,
    { nodes: item.nodes },
  ]))

  return {
    iconMap,
    iconNames,
    processed: sorted,
  }
}

/**
 * Resolves the in-memory icon IR in read-only mode without mutating `icons/`.
 *
 * @param {object | null | undefined} iconIr
 * @param {{ includeSvg?: boolean }} [options]
 */
export async function resolveIconIr(iconIr, { includeSvg = false } = {}) {
  const hasBaseIr = Boolean(iconIr?.iconMap && iconIr?.iconNames && iconIr?.processed)
  const hasSvgContent = hasBaseIr && (!includeSvg || Boolean(iconIr.processed[0]?.finalSvg))

  if (hasSvgContent) {
    return iconIr
  }

  if (includeSvg) {
    const processed = await processAllIcons({ writeNormalized: false })
    return buildIrFromProcessed(processed)
  }

  try {
    const iconMap = await readIconMap()
    return createIconIrFromMap(iconMap)
  }
  catch {
    const processed = await processAllIcons({ writeNormalized: false })
    return buildIrFromProcessed(processed)
  }
}
