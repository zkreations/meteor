import config from '../config/icons.config.js'
import { logInfo, syncDirectoryFiles } from './fs-utils.js'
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

  const rootEntries = []
  if (createIconSource) {
    rootEntries.push([
      `create-icon.${ext}`,
      createIconSource(),
    ])
  }
  if (createIconTypesSource) {
    rootEntries.push([
      'create-icon.d.ts',
      createIconTypesSource(),
    ])
  }
  for (const [relativePath, content] of Object.entries(sharedFiles)) {
    rootEntries.push([relativePath, content])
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
    syncDirectoryFiles(iconsDirUrl, iconEntries, { concurrency }),
  ])

  // Write barrel indexes last so watchers never observe exports pointing to missing leaves,
  // and reconcile root src/ while preserving the icons/ subdirectory.
  rootEntries.push(
    [
      `index.${indexExt}`,
      buildIndexSource(iconNames),
    ],
    [
      'index.d.ts',
      buildIndexTypesSource(iconNames),
    ],
  )
  await syncDirectoryFiles(srcDirUrl, rootEntries, {
    concurrency,
    preserve: ['icons'],
  })

  logInfo(`${label} package generated (${iconNames.length} icons)`)
}
