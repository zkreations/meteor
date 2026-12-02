import config, { getPackageSrcDirUrl } from '../../config/icons.config.js'
import { emitFrameworkPackage } from '../../pipeline/emit-framework.js'
import { jsLiteral } from '../../pipeline/svg-utils.js'
import { loadRuntimeTemplate } from './runtime-loader.js'

const RUNTIME_URL = new URL('./runtimes/vue.js', import.meta.url)

function buildCreateIconTypesSource() {
  return `import type { DefineComponent, SVGAttributes } from 'vue'

export type IconAttrs = Record<string, string | number | boolean>

export interface IconNode {
  tag: string
  attrs: IconAttrs
  children?: IconNode[]
}

export interface MeteorIconProps extends /* @vue-ignore */ Omit<SVGAttributes, 'color'> {
  size?: string | number
  strokeWidth?: string | number
  color?: string
  minimal?: boolean
}

export type MeteorIconComponent = DefineComponent<MeteorIconProps>

export declare function createIcon(iconName: string, iconNode: IconNode[]): MeteorIconComponent
`
}

function buildIconModuleSource(iconName, nodes, componentName) {
  const iconNodeLiteral = jsLiteral(nodes)

  return `import { createIcon } from '../create-icon.js'

const iconNode = ${iconNodeLiteral}

const ${componentName} = /*#__PURE__*/ createIcon('${iconName}', iconNode)

export default ${componentName}
`
}

export async function generateVuePackage(iconIr) {
  const createIconContent = await loadRuntimeTemplate(RUNTIME_URL, config.runtimeDefaults)

  await emitFrameworkPackage({
    label: 'Vue',
    srcDirUrl: getPackageSrcDirUrl('vue'),
    ext: 'js',
    iconIr,
    createIconSource: () => createIconContent,
    createIconTypesSource: buildCreateIconTypesSource,
    buildIconSource: buildIconModuleSource,
  })
}
