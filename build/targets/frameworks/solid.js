import config, { getPackageSrcDirUrl } from '../../config/icons.config.js'
import { emitFrameworkPackage } from '../../pipeline/emit-framework.js'
import { nodeToMarkup } from '../../pipeline/svg-utils.js'
import { loadRuntimeTemplate } from './runtime-loader.js'

const RUNTIME_URL = new URL('./runtimes/solid.jsx', import.meta.url)

function buildCreateIconTypesSource() {
  return `import type { Component } from 'solid-js'
import type { JSX } from '@solidjs/web'

export interface MeteorIconProps extends Omit<JSX.SvgSVGAttributes<SVGSVGElement>, 'color'> {
  size?: string | number
  strokeWidth?: string | number
  color?: string
  minimal?: boolean
}

export type MeteorIconComponent = Component<MeteorIconProps>

export declare function createIcon(
  iconName: string,
  renderChildren: () => JSX.Element,
): MeteorIconComponent
`
}

function buildIconModuleSource(iconName, nodes, componentName) {
  const indent = nodes.length > 1
    ? '\n    '
    : '\n'
  const markup = nodes.map(node => nodeToMarkup(node, { selfClosing: true })).join(indent)
  const childrenBody = nodes.length > 1
    ? `(\n  <>\n    ${markup}\n  </>\n)`
    : markup

  return `import { createIcon } from '../create-icon.jsx'

const ${componentName} = /*#__PURE__*/ createIcon('${iconName}', () => ${childrenBody})

export default ${componentName}
`
}

export async function generateSolidPackage(iconIr) {
  const createIconContent = await loadRuntimeTemplate(RUNTIME_URL, config.runtimeDefaults)

  await emitFrameworkPackage({
    label: 'Solid',
    srcDirUrl: getPackageSrcDirUrl('solid'),
    ext: 'jsx',
    iconIr,
    createIconSource: () => createIconContent,
    createIconTypesSource: buildCreateIconTypesSource,
    buildIconSource: buildIconModuleSource,
  })
}
