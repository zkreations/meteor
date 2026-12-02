import process from 'node:process'
import { emitFrameworkPackage } from './core/emit-framework.js'
import { isDirectRun, jsLiteral, normalizeJsxNodes } from './core/framework-utils.js'
import { buildReactLikeCreateIconSource } from './core/react-like-icon-template.js'
import { buildPreactCreateIconTypesSource } from './core/react-like-icon-types.js'

const PREACT_DIR = new URL('../packages/preact/src/', import.meta.url)

function buildIconModuleSource(iconName, nodes, componentName) {
  const iconNodeLiteral = jsLiteral(normalizeJsxNodes(nodes))

  return `import { createIcon } from '../create-icon.js'

const iconNode = ${iconNodeLiteral}

const ${componentName} = /*#__PURE__*/ createIcon('${iconName}', iconNode)

export default ${componentName}
`
}

function buildIconTypesSource(_iconName, componentName) {
  return `import type { MeteorIconComponent } from '../create-icon.js'

declare const ${componentName}: MeteorIconComponent

export default ${componentName}
`
}

export async function generatePreactPackage(iconIr) {
  await emitFrameworkPackage({
    label: 'Preact',
    srcDirUrl: PREACT_DIR,
    ext: 'js',
    iconIr,
    createIconSource: () => buildReactLikeCreateIconSource('preact/compat'),
    createIconTypesSource: buildPreactCreateIconTypesSource,
    buildIconSource: buildIconModuleSource,
    buildIconTypesSource,
  })
}

if (isDirectRun(import.meta.url)) {
  generatePreactPackage().catch((error) => {
    console.error('Error generating Preact package:', error.message)
    process.exit(1)
  })
}
