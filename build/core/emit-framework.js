import fs from 'node:fs/promises'
import {
  buildNamedExportsIndex,
  createIconIrFromMap,
  mapConcurrent,
  readIconMap,
  resetDir,
  toPascalCase,
} from './framework-utils.js'

const DEFAULT_CONCURRENCY = 48

export async function resolveIconIr(iconIr) {
  if (iconIr?.iconMap && iconIr?.iconNames && iconIr?.processed) {
    return iconIr
  }

  const iconMap = await readIconMap()
  return createIconIrFromMap(iconMap)
}

/**
 * Shared concurrent emitter for framework icon packages.
 */
export async function emitFrameworkPackage({
  label,
  srcDirUrl,
  ext,
  indexExt = ext,
  iconIr,
  createIconSource,
  createIconTypesSource,
  buildIconSource,
  buildIconTypesSource,
  buildIndexSource = names => buildNamedExportsIndex(names, ext),
  buildIndexTypesSource = names => buildNamedExportsIndex(names, ext),
  concurrency = DEFAULT_CONCURRENCY,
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

  console.warn(`${label} package generated (${iconNames.length} icons)`)
}
