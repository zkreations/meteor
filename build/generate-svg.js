import fs from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'

import { isDirectRun, toPascalCase } from './core/framework-utils.js'
import { processAllIcons } from './core/icons-pipeline.js'
import config from './icons.config.js'
import svgoConfig from './svgo.config.js'

function toTitleFromIconName(iconName) {
  return iconName
    .split('-')
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

function getDefaultMetadata(iconName) {
  return {
    name: iconName,
    title: toTitleFromIconName(iconName),
    categories: [],
    tags: [],
    keywords: [],
  }
}

function sortCaseInsensitive(a, b) {
  return a.localeCompare(b, undefined, { sensitivity: 'base' })
}

async function syncIconMetadata(iconsDir, svgIconNames, { checkOnly = false } = {}) {
  const svgIconSet = new Set(svgIconNames)
  const entries = await fs.readdir(iconsDir, { withFileTypes: true })

  const metadataIconNames = entries
    .filter(entry => entry.isFile() && entry.name.endsWith('.json'))
    .map(entry => path.basename(entry.name, '.json'))

  const metadataSet = new Set(metadataIconNames)

  const missingMetadata = [...svgIconSet]
    .filter(iconName => !metadataSet.has(iconName))
    .sort(sortCaseInsensitive)

  const orphanMetadata = metadataIconNames
    .filter(iconName => !svgIconSet.has(iconName))
    .sort(sortCaseInsensitive)

  if (checkOnly) {
    if (missingMetadata.length > 0 || orphanMetadata.length > 0) {
      throw new Error(
        `Metadata out of sync (missing: [${missingMetadata.join(', ')}], orphan: [${orphanMetadata.join(', ')}])`,
      )
    }
    return
  }

  for (const iconName of missingMetadata) {
    const metadataPath = path.join(iconsDir, `${iconName}.json`)
    const metadataContent = JSON.stringify(getDefaultMetadata(iconName), null, 2)
    await fs.writeFile(metadataPath, `${metadataContent}\n`, 'utf8')
  }

  for (const iconName of orphanMetadata) {
    const metadataPath = path.join(iconsDir, `${iconName}.json`)
    await fs.unlink(metadataPath)
  }
}

export async function generateIconsFiles({ checkOnly = false } = {}) {
  const processed = await processAllIcons({
    iconsDir: config.iconsDir,
    writeNormalized: !checkOnly,
    svgoConfig,
    defaultSvgAttributes: config.defaultSvgAttributes,
  })

  if (checkOnly) {
    const unnormalized = processed.filter(item => item.changed).map(item => item.iconName)
    if (unnormalized.length > 0) {
      throw new Error(`SVGs are not normalized (${unnormalized.join(', ')}). Run \`pnpm build\` first.`)
    }
  }

  const svgIconNames = processed.map(({ iconName }) => iconName)
  await syncIconMetadata(config.iconsDir, svgIconNames, { checkOnly })

  const iconMap = Object.fromEntries(
    processed.map(({ iconName, nodes }) => [
      iconName,
      { nodes },
    ]),
  )
  const iconNames = Object.keys(iconMap).sort((a, b) => a.localeCompare(b))

  await fs.mkdir(config.outputDir, { recursive: true })
  await fs.writeFile(path.join(config.outputDir, config.jsonFilename), JSON.stringify(iconMap), 'utf8')

  console.warn('SVG files processed, metadata synchronized, and icons.json generated')

  return {
    iconMap,
    iconNames,
    processed: processed.map(item => ({
      ...item,
      pascalName: toPascalCase(item.iconName),
    })),
  }
}

if (isDirectRun(import.meta.url)) {
  const checkOnly = process.argv.includes('--check')
  generateIconsFiles({ checkOnly }).catch((error) => {
    console.error('Error:', error.message)
    process.exit(1)
  })
}
