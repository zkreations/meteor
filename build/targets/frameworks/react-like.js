import config, { getPackageSrcDirUrl } from '../../config/icons.config.js'
import { emitFrameworkPackage } from '../../pipeline/emit-framework.js'
import { jsLiteral, normalizeJsxNodes } from '../../pipeline/svg-utils.js'
import { loadRuntimeTemplate } from './runtime-loader.js'

const RUNTIME_URL = new URL('./runtimes/react-like.js', import.meta.url)

function buildIconModuleSource(iconName, nodes, componentName) {
  const iconNodeLiteral = jsLiteral(normalizeJsxNodes(nodes))

  return `import { createIcon } from '../create-icon.js'

const iconNode = ${iconNodeLiteral}

const ${componentName} = /*#__PURE__*/ createIcon('${iconName}', iconNode)

export default ${componentName}
`
}

function buildReactCreateIconTypesSource() {
  return `import type * as React from 'react'

export type IconAttrs = Record<string, string | number | boolean>

export interface IconNode {
  tag: string
  attrs: IconAttrs
  children?: IconNode[]
}

export interface MeteorIconProps extends Omit<React.SVGProps<SVGSVGElement>, 'color'> {
  size?: string | number
  strokeWidth?: string | number
  color?: string
  minimal?: boolean
}

export type MeteorIconComponent = React.ForwardRefExoticComponent<
  MeteorIconProps & React.RefAttributes<SVGSVGElement>
>

export declare function createIcon(iconName: string, iconNode: IconNode[]): MeteorIconComponent
`
}

function buildPreactCreateIconTypesSource() {
  return `import type { JSX, Ref } from 'preact'

export type IconAttrs = Record<string, string | number | boolean>

export interface IconNode {
  tag: string
  attrs: IconAttrs
  children?: IconNode[]
}

export interface MeteorIconProps extends Omit<JSX.SVGAttributes<SVGSVGElement>, 'color'> {
  size?: string | number
  strokeWidth?: string | number
  color?: string
  minimal?: boolean
}

export type MeteorIconComponent = (props: MeteorIconProps & { ref?: Ref<SVGSVGElement> }) => JSX.Element

export declare function createIcon(iconName: string, iconNode: IconNode[]): MeteorIconComponent
`
}

function createReactLikeGenerator({ key, label, runtimeImport, createIconTypesSource }) {
  const srcDirUrl = getPackageSrcDirUrl(key)

  return async function generatePackage(iconIr) {
    const createIconContent = await loadRuntimeTemplate(RUNTIME_URL, config.runtimeDefaults, {
      __RUNTIME_IMPORT__: runtimeImport,
    })

    await emitFrameworkPackage({
      label,
      srcDirUrl,
      ext: 'js',
      iconIr,
      createIconSource: () => createIconContent,
      createIconTypesSource,
      buildIconSource: buildIconModuleSource,
    })
  }
}

export const generateReactPackage = createReactLikeGenerator({
  key: 'react',
  label: 'React',
  runtimeImport: 'react',
  createIconTypesSource: buildReactCreateIconTypesSource,
})

export const generatePreactPackage = createReactLikeGenerator({
  key: 'preact',
  label: 'Preact',
  runtimeImport: 'preact/compat',
  createIconTypesSource: buildPreactCreateIconTypesSource,
})
