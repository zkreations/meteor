import fs from 'node:fs/promises'
import path from 'node:path'
import {
  createDraftIconMetadata,
  ICON_NAME_RE,
  validateIconMetadata,
} from '../../shared/icon-metadata-schema.js'
import config from '../config/icons.config.js'
import svgoConfig from '../config/svgo.config.js'
import { compareAscii, logInfo, mapConcurrent, readSvgFiles } from './fs-utils.js'
import { normalizeSvgContent, toPascalCase } from './svg-utils.js'

export async function processIconFile(filePath, options = {}) {
  const {
    writeNormalized = false,
    svgoConfig: customSvgo = svgoConfig,
    defaultSvgAttributes = config.defaultSvgAttributes,
  } = options

  const fileName = path.basename(filePath)
  const iconName = path.basename(fileName, '.svg')
  const rawSvg = await fs.readFile(filePath, 'utf8')

  const { finalSvg, nodes, innerContent } = normalizeSvgContent(rawSvg, iconName, {
    svgoConfig: customSvgo,
    defaultSvgAttributes,
  })

  const changed = finalSvg !== rawSvg
  if (writeNormalized && changed) {
    await fs.writeFile(filePath, finalSvg, 'utf8')
  }

  return {
    iconName,
    pascalName: toPascalCase(iconName),
    filePath,
    nodes,
    finalSvg,
    innerContent,
    changed,
  }
}

export async function processAllIcons({
  iconsDir = config.iconsDir,
  concurrency = config.concurrency.read,
  writeNormalized = false,
  svgoConfig: customSvgo = svgoConfig,
  defaultSvgAttributes = config.defaultSvgAttributes,
} = {}) {
  const files = await readSvgFiles(iconsDir)
  return mapConcurrent(files, concurrency, filePath => processIconFile(filePath, {
    writeNormalized,
    svgoConfig: customSvgo,
    defaultSvgAttributes,
  }))
}

const JS_IDENTIFIER_RE = /^[A-Z][A-Za-z0-9]*$/

function validateIconNames(svgIconNames) {
  const seenPascal = new Map()
  const errors = []

  for (const iconName of [...svgIconNames].sort(compareAscii)) {
    const pascalName = toPascalCase(iconName)
    if (!ICON_NAME_RE.test(iconName) || !JS_IDENTIFIER_RE.test(pascalName)) {
      errors.push(`Invalid icon name "${iconName}" (${pascalName})`)
    }
    if (seenPascal.has(pascalName)) {
      errors.push(`PascalCase collision "${pascalName}": "${seenPascal.get(pascalName)}" and "${iconName}"`)
    }
    else {
      seenPascal.set(pascalName, iconName)
    }
  }

  if (errors.length > 0) {
    throw new Error(`Invalid icon names:\n- ${errors.join('\n- ')}`)
  }
}

async function validateAllMetadata(iconsDir, svgIconNames) {
  const issues = await mapConcurrent(
    [...svgIconNames].sort(compareAscii),
    config.concurrency.read,
    async (iconName) => {
      const metadataPath = path.join(iconsDir, `${iconName}.json`)
      try {
        const raw = await fs.readFile(metadataPath, 'utf8')
        const meta = JSON.parse(raw)
        const errors = validateIconMetadata(meta, iconName)
        return errors.map(err => `${iconName}.json: ${err}`)
      }
      catch (error) {
        return [`${iconName}.json: ${error.message}`]
      }
    },
  )

  const flatIssues = issues.flat()
  if (flatIssues.length > 0) {
    throw new Error(`Invalid icon metadata:\n- ${flatIssues.join('\n- ')}`)
  }
}

async function syncIconMetadata(iconsDir, svgIconNames, { checkOnly = false } = {}) {
  validateIconNames(svgIconNames)

  const svgIconSet = new Set(svgIconNames)
  const entries = await fs.readdir(iconsDir, { withFileTypes: true })

  if (checkOnly) {
    const extraFiles = entries
      .filter(entry => !entry.isFile() || (!entry.name.endsWith('.svg') && !entry.name.endsWith('.json')))
      .map(entry => entry.name)
      .sort(compareAscii)

    if (extraFiles.length > 0) {
      throw new Error(`Unexpected files in icons directory: ${extraFiles.join(', ')}`)
    }
  }

  const metadataIconNames = entries
    .filter(entry => entry.isFile() && entry.name.endsWith('.json'))
    .map(entry => path.basename(entry.name, '.json'))

  const metadataSet = new Set(metadataIconNames)

  const missingMetadata = [...svgIconSet]
    .filter(iconName => !metadataSet.has(iconName))
    .sort(compareAscii)

  const orphanMetadata = metadataIconNames
    .filter(iconName => !svgIconSet.has(iconName))
    .sort(compareAscii)

  if (checkOnly) {
    if (missingMetadata.length > 0 || orphanMetadata.length > 0) {
      throw new Error(
        `Metadata out of sync (missing: [${missingMetadata.join(', ')}], orphan: [${orphanMetadata.join(', ')}])`,
      )
    }
    await validateAllMetadata(iconsDir, svgIconNames)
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

  for (const iconName of orphanMetadata) {
    const metadataPath = path.join(iconsDir, `${iconName}.json`)
    await fs.unlink(metadataPath)
  }
}

export async function writeIconsJson(outputDir, iconMap, jsonFilename = config.jsonFilename) {
  await fs.mkdir(outputDir, { recursive: true })
  await fs.writeFile(path.join(outputDir, jsonFilename), JSON.stringify(iconMap), 'utf8')
}

export async function syncIcons({
  checkOnly = false,
  iconsDir = config.iconsDir,
  outputDir = config.outputDir,
} = {}) {
  const processed = await processAllIcons({
    iconsDir,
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
  await syncIconMetadata(iconsDir, svgIconNames, { checkOnly })

  const sortedProcessed = [...processed].sort((a, b) => compareAscii(a.iconName, b.iconName))
  const iconNames = sortedProcessed.map(({ iconName }) => iconName)
  const iconMap = Object.fromEntries(
    sortedProcessed.map(({ iconName, nodes }) => [
      iconName,
      { nodes },
    ]),
  )

  await writeIconsJson(outputDir, iconMap)

  logInfo('SVG files processed, metadata synchronized, and icons.json generated')

  return {
    iconMap,
    iconNames,
    processed: sortedProcessed,
  }
}
