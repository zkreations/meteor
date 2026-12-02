import process from 'node:process'
import { emitFrameworkPackage } from './core/emit-framework.js'
import { isDirectRun, jsLiteral } from './core/framework-utils.js'

const VUE_DIR = new URL('../packages/vue/src/', import.meta.url)

function buildCreateIconSource() {
  return `import { defineComponent, h } from 'vue'

function renderNodes(nodes) {
  return nodes.map((node) => {
    const children = node.children ? renderNodes(node.children) : []
    return h(node.tag, node.attrs || {}, children)
  })
}

export function createIcon(iconName, iconNode) {
  return defineComponent({
    name: iconName,
    inheritAttrs: false,
    props: {
      size: {
        type: [String, Number],
        default: 24,
      },
      strokeWidth: {
        type: [String, Number],
        default: 2,
      },
      color: {
        type: String,
        default: 'currentColor',
      },
      minimal: {
        type: Boolean,
        default: false,
      },
    },
    setup(props, { attrs }) {
      return () => {
        const { class: attrsClass, ...restAttrs } = attrs
        const mergedClass = attrsClass
          ? ['i i-' + iconName, attrsClass]
          : 'i i-' + iconName

        const svgAttrs = props.minimal
          ? { viewBox: '0 0 24 24', class: mergedClass, ...restAttrs }
          : {
              xmlns: 'http://www.w3.org/2000/svg',
              width: props.size,
              height: props.size,
              viewBox: '0 0 24 24',
              fill: 'none',
              stroke: props.color,
              'stroke-width': props.strokeWidth,
              'stroke-linecap': 'round',
              'stroke-linejoin': 'round',
              class: mergedClass,
              ...restAttrs,
            }

        return h('svg', svgAttrs, renderNodes(iconNode))
      }
    },
  })
}
`
}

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

function buildIconTypesSource(_iconName, componentName) {
  return `import type { MeteorIconComponent } from '../create-icon.js'

declare const ${componentName}: MeteorIconComponent

export default ${componentName}
`
}

export async function generateVuePackage(iconIr) {
  await emitFrameworkPackage({
    label: 'Vue',
    srcDirUrl: VUE_DIR,
    ext: 'js',
    iconIr,
    createIconSource: buildCreateIconSource,
    createIconTypesSource: buildCreateIconTypesSource,
    buildIconSource: buildIconModuleSource,
    buildIconTypesSource,
  })
}

if (isDirectRun(import.meta.url)) {
  generateVuePackage().catch((error) => {
    console.error('Error generating Vue package:', error.message)
    process.exit(1)
  })
}
