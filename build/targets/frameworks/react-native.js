import config, { getPackageSrcDirUrl } from '../../config/icons.config.js'
import { emitFrameworkPackage } from '../../pipeline/emit-framework.js'
import { jsLiteral, normalizeJsxNodes } from '../../pipeline/svg-utils.js'
import { loadRuntimeTemplate } from './runtime-loader.js'

const RUNTIME_URL = new URL('./runtimes/react-native.js', import.meta.url)

function buildIconModuleSource(iconName, nodes, componentName) {
  const iconNodeLiteral = jsLiteral(normalizeJsxNodes(nodes))

  return `import { createIcon } from '../create-icon.js'

const iconNode = ${iconNodeLiteral}

const ${componentName} = /*#__PURE__*/ createIcon('${iconName}', iconNode)

export default ${componentName}
`
}

function buildCreateIconTypesSource() {
  return `import type * as React from 'react'
import type { Svg, SvgProps } from 'react-native-svg'

export type IconAttrs = Record<string, string | number | boolean>

export interface IconNode {
  tag: string
  attrs: IconAttrs
  children?: IconNode[]
}

export interface MeteorIconProps extends Omit<SvgProps, 'color'> {
  size?: string | number
  strokeWidth?: string | number
  color?: string
}

export type MeteorIconComponent = React.ForwardRefExoticComponent<
  MeteorIconProps & React.RefAttributes<Svg>
>

export declare function createIcon(iconName: string, iconNode: IconNode[]): MeteorIconComponent
`
}

export async function generateReactNativePackage(iconIr) {
  const srcDirUrl = getPackageSrcDirUrl('react-native')
  const createIconContent = await loadRuntimeTemplate(RUNTIME_URL, config.runtimeDefaults)

  await emitFrameworkPackage({
    label: 'React Native',
    srcDirUrl,
    ext: 'js',
    iconIr,
    createIconSource: () => createIconContent,
    createIconTypesSource: buildCreateIconTypesSource,
    buildIconSource: buildIconModuleSource,
  })
}
