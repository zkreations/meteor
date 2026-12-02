import fs from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'

import { isDirectRun, toPascalCase } from './core/framework-utils.js'
import { createDraftIconMetadata } from './core/icon-metadata-schema.js'
import { processAllIcons } from './core/icons-pipeline.js'
import config from './icons.config.js'
import svgoConfig from './svgo.config.js'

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
    const metadataContent = JSON.stringify(createDraftIconMetadata(iconName), null, 2)
    await fs.writeFile(metadataPath, `${metadataContent}\n`, 'utf8')
  }

  if (missingMetadata.length > 0) {
    const createdFiles = missingMetadata.map(name => `icons/${name}.json`).join(', ')
    console.warn(
      `[meteor-icons] Created draft metadata (${createdFiles}). Fill "categories", "tags", and "keywords" before running \`pnpm test\`.`,
    )
  }

  if (missingMetadata.length > 0) {
    console.warn(
      `Created draft metadata (${missingMetadata.map(name => `icons/${name}.json`).join(', ')}). Fill in categories, tags, and keywords before running \`pnpm test\`.`,
    )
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
