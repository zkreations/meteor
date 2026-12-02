import process from 'node:process'
import { emitFrameworkPackage } from './core/emit-framework.js'
import { isDirectRun, nodeToMarkup } from './core/framework-utils.js'

const SOLID_DIR = new URL('../packages/solid/src/', import.meta.url)

function buildCreateIconSource() {
  return `import { omit } from 'solid-js'

export function createIcon(iconName, renderChildren) {
  return function MeteorIcon(props) {
    const rest = omit(props, ['size', 'strokeWidth', 'color', 'class', 'minimal'])
    const mergedClass = () => (props.class ? 'i i-' + iconName + ' ' + props.class : 'i i-' + iconName)

    return (
      <svg
        {...rest}
        xmlns={props.minimal ? undefined : 'http://www.w3.org/2000/svg'}
        width={props.minimal ? undefined : (props.size ?? 24)}
        height={props.minimal ? undefined : (props.size ?? 24)}
        viewBox="0 0 24 24"
        fill={props.minimal ? undefined : 'none'}
        stroke={props.minimal ? undefined : (props.color ?? 'currentColor')}
        stroke-width={props.minimal ? undefined : (props.strokeWidth ?? 2)}
        stroke-linecap={props.minimal ? undefined : 'round'}
        stroke-linejoin={props.minimal ? undefined : 'round'}
        class={mergedClass()}
      >
        {renderChildren()}
      </svg>
    )
  }
}
`
}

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

function buildIconTypesSource(_iconName, componentName) {
  return `import type { MeteorIconComponent } from '../create-icon.jsx'

declare const ${componentName}: MeteorIconComponent

export default ${componentName}
`
}

export async function generateSolidPackage(iconIr) {
  await emitFrameworkPackage({
    label: 'Solid',
    srcDirUrl: SOLID_DIR,
    ext: 'jsx',
    iconIr,
    createIconSource: buildCreateIconSource,
    createIconTypesSource: buildCreateIconTypesSource,
    buildIconSource: buildIconModuleSource,
    buildIconTypesSource,
  })
}

if (isDirectRun(import.meta.url)) {
  generateSolidPackage().catch((error) => {
    console.error('Error generating Solid package:', error.message)
    process.exit(1)
  })
}
