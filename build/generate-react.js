import process from 'node:process'
import { emitFrameworkPackage } from './core/emit-framework.js'
import { isDirectRun, jsLiteral, normalizeJsxNodes } from './core/framework-utils.js'
import { buildReactLikeCreateIconSource } from './core/react-like-icon-template.js'
import { buildReactCreateIconTypesSource } from './core/react-like-icon-types.js'

const REACT_DIR = new URL('../packages/react/src/', import.meta.url)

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

export async function generateReactPackage(iconIr) {
  await emitFrameworkPackage({
    label: 'React',
    srcDirUrl: REACT_DIR,
    ext: 'js',
    iconIr,
    createIconSource: () => buildReactLikeCreateIconSource('react'),
    createIconTypesSource: buildReactCreateIconTypesSource,
    buildIconSource: buildIconModuleSource,
    buildIconTypesSource,
  })
}

if (isDirectRun(import.meta.url)) {
  generateReactPackage().catch((error) => {
    console.error('Error generating React package:', error.message)
    process.exit(1)
  })
}
