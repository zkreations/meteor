import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ngPackagr } from 'ng-packagr'
import config, { getPackageDirUrl, getPackageSrcDirUrl } from '../../config/icons.config.js'
import { logInfo, syncDirectoryFiles, writeIfChanged } from '../../pipeline/fs-utils.js'
import { resolveIconIr } from '../../pipeline/icons-ir.js'
import { jsLiteral, toPascalCase } from '../../pipeline/svg-utils.js'
import { loadRuntimeTemplate } from './runtime-loader.js'

const RUNTIME_URL = new URL('./runtimes/angular-icon.component.ts', import.meta.url)

function buildTypesSource() {
  return `export type IconAttrs = Record<string, string | number | boolean>

export interface IconNode {
  readonly tag: string
  readonly attrs: IconAttrs
  readonly children?: readonly IconNode[]
}

export interface MeteorIconData {
  readonly name: string
  readonly nodes: readonly IconNode[]
}
`
}

function buildPublicApiSource(iconNames) {
  const iconExports = iconNames
    .map((iconName) => {
      const pascalName = toPascalCase(iconName)
      return `export { ${pascalName} } from './icons/${iconName}'`
    })
    .join('\n')

  return `export { MeteorIcon } from './meteor-icon.component'
export type { IconAttrs, IconNode, MeteorIconData } from './types'
${iconExports}
`
}

function buildIconTsSource(iconName, nodes, componentName) {
  const dataLiteral = jsLiteral({ name: iconName, nodes })

  return `import type { MeteorIconData } from '../types'

export const ${componentName}: MeteorIconData = ${dataLiteral}

export default ${componentName}
`
}

function buildSubpathIconJsSource(iconName, nodes, componentName) {
  const dataLiteral = jsLiteral({ name: iconName, nodes })

  return `export const ${componentName} = ${dataLiteral}

export default ${componentName}
`
}

function buildSubpathIconDtsSource(componentName) {
  return `import type { MeteorIconData } from '../types/meteor-icons-angular'

export declare const ${componentName}: MeteorIconData
export default ${componentName}
`
}

export async function generateAngularPackage(iconIr) {
  const { iconMap, iconNames } = await resolveIconIr(iconIr)
  const pkgDirUrl = getPackageDirUrl('angular')
  const srcDirUrl = getPackageSrcDirUrl('angular')
  const srcIconsDirUrl = new URL('./icons/', srcDirUrl)
  const distDirUrl = new URL('./dist/', pkgDirUrl)
  const distIconsDirUrl = new URL('./icons/', distDirUrl)

  const componentSource = await loadRuntimeTemplate(RUNTIME_URL, config.runtimeDefaults)
  const srcIconEntries = iconNames.map((iconName) => {
    const nodes = iconMap[iconName]?.nodes || []
    const pascalName = toPascalCase(iconName)
    return [
      `${iconName}.ts`,
      buildIconTsSource(iconName, nodes, pascalName),
    ]
  })

  await Promise.all([
    writeIfChanged(new URL('./types.ts', srcDirUrl), buildTypesSource()),
    writeIfChanged(new URL('./meteor-icon.component.ts', srcDirUrl), componentSource),
    syncDirectoryFiles(srcIconsDirUrl, srcIconEntries, { concurrency: config.concurrency.write }),
  ])

  await writeIfChanged(new URL('./public-api.ts', srcDirUrl), buildPublicApiSource(iconNames))

  const pkgDirPath = fileURLToPath(pkgDirUrl)
  await ngPackagr()
    .forProject(path.join(pkgDirPath, 'ng-package.json'))
    .withTsConfig(path.join(pkgDirPath, 'tsconfig.lib.json'))
    .build()

  const distIconEntries = iconNames.flatMap((iconName) => {
    const nodes = iconMap[iconName]?.nodes || []
    const pascalName = toPascalCase(iconName)
    return [
      [
        `${iconName}.mjs`,
        buildSubpathIconJsSource(iconName, nodes, pascalName),
      ],
      [
        `${iconName}.d.ts`,
        buildSubpathIconDtsSource(pascalName),
      ],
    ]
  })
  await syncDirectoryFiles(distIconsDirUrl, distIconEntries, { concurrency: config.concurrency.write })

  logInfo(`Angular package generated (${iconNames.length} icons)`)
}
