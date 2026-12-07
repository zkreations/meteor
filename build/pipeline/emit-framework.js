import config from '../config/icons.config.js'
import { logInfo, syncDirectoryFiles, writeIfChanged } from './fs-utils.js'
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

  const sharedWrites = []
  if (createIconSource) {
    sharedWrites.push(writeIfChanged(new URL(`./create-icon.${ext}`, srcDirUrl), createIconSource()))
  }
  if (createIconTypesSource) {
    sharedWrites.push(writeIfChanged(new URL('./create-icon.d.ts', srcDirUrl), createIconTypesSource()))
  }
  for (const [relativePath, content] of Object.entries(sharedFiles)) {
    sharedWrites.push(writeIfChanged(new URL(`./${relativePath}`, srcDirUrl), content))
  }

  const iconEntries = iconNames.flatMap((iconName) => {
    const nodes = iconMap[iconName]?.nodes || []
    const pascalName = toPascalCase(iconName)
    return [
      [
        `${iconName}.${ext}`,
        buildIconSource(iconName, nodes, pascalName),
      ],
      [
        `${iconName}.d.ts`,
        buildIconTypesSource(iconName, pascalName),
      ],
    ]
  })

  await Promise.all([
    ...sharedWrites,
    syncDirectoryFiles(iconsDirUrl, iconEntries, { concurrency }),
  ])

  // Write barrel indexes last so watchers never observe exports pointing to missing leaves.
  await Promise.all([
    writeIfChanged(new URL(`./index.${indexExt}`, srcDirUrl), buildIndexSource(iconNames)),
    writeIfChanged(new URL('./index.d.ts', srcDirUrl), buildIndexTypesSource(iconNames)),
  ])

  logInfo(`${label} package generated (${iconNames.length} icons)`)
}
