import fs from 'node:fs/promises'
import config from '../config/icons.config.js'
import { logInfo, mapConcurrent, resetDir } from './fs-utils.js'
import { resolveIconIr } from './icons-ir.js'
import { buildNamedExportsIndex, toPascalCase } from './svg-utils.js'

export function buildSharedIconTypesSource(componentName, typesImportPath) {
  return `import type { MeteorIconComponent } from '${typesImportPath}'

declare const ${componentName}: MeteorIconComponent

export default ${componentName}
`
}

/**
 * Shared concurrent emitter for framework icon packages.
 */
export async function emitFrameworkPackage({
  label,
  srcDirUrl,
  ext,
  indexExt = ext,
  typesImportPath = `../create-icon.${ext}`,
  iconIr,
  createIconSource,
  createIconTypesSource,
  sharedFiles = {},
  buildIconSource,
  buildIconTypesSource = (_iconName, componentName) => buildSharedIconTypesSource(componentName, typesImportPath),
  buildIndexSource = names => buildNamedExportsIndex(names, ext),
  buildIndexTypesSource = names => buildNamedExportsIndex(names, ext),
  concurrency = config.concurrency.write,
}) {
  const { iconMap, iconNames } = await resolveIconIr(iconIr)
  const iconsDirUrl = new URL('./icons/', srcDirUrl)

  await resetDir(iconsDirUrl)
  await fs.mkdir(srcDirUrl, { recursive: true })

  const rootWrites = [
    fs.writeFile(new URL(`./index.${indexExt}`, srcDirUrl), buildIndexSource(iconNames), 'utf8'),
    fs.writeFile(new URL('./index.d.ts', srcDirUrl), buildIndexTypesSource(iconNames), 'utf8'),
  ]

  if (createIconSource) {
    rootWrites.push(fs.writeFile(new URL(`./create-icon.${ext}`, srcDirUrl), createIconSource(), 'utf8'))
  }
  if (createIconTypesSource) {
    rootWrites.push(fs.writeFile(new URL('./create-icon.d.ts', srcDirUrl), createIconTypesSource(), 'utf8'))
  }

  for (const [relativePath, content] of Object.entries(sharedFiles)) {
    rootWrites.push(fs.writeFile(new URL(`./${relativePath}`, srcDirUrl), content, 'utf8'))
  }

  await Promise.all(rootWrites)

  await mapConcurrent(iconNames, concurrency, async (iconName) => {
    const nodes = iconMap[iconName]?.nodes || []
    const pascalName = toPascalCase(iconName)

    await Promise.all([
      fs.writeFile(
        new URL(`./${iconName}.${ext}`, iconsDirUrl),
        buildIconSource(iconName, nodes, pascalName),
        'utf8',
      ),
      fs.writeFile(
        new URL(`./${iconName}.d.ts`, iconsDirUrl),
        buildIconTypesSource(iconName, pascalName),
        'utf8',
      ),
    ])
  })

  logInfo(`${label} package generated (${iconNames.length} icons)`)
}
