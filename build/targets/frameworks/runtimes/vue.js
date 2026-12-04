import { defineComponent, h } from 'vue'

/* __DEFAULTS_START__ */
const DEFAULTS = {
  size: 24,
  strokeWidth: 2,
  color: 'currentColor',
  fill: 'none',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  viewBox: '0 0 24 24',
}
/* __DEFAULTS_END__ */

function renderNodes(nodes) {
  return nodes.map((node) => {
    const children = node.children
      ? renderNodes(node.children)
      : []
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
        default: DEFAULTS.size,
      },
      strokeWidth: {
        type: [String, Number],
        default: DEFAULTS.strokeWidth,
      },
      color: {
        type: String,
        default: DEFAULTS.color,
      },
    },
    setup(props, { attrs }) {
      return () => {
        const { class: attrsClass, ...restAttrs } = attrs
        const mergedClass = attrsClass
          ? [`i i-${iconName}`, attrsClass]
          : `i i-${iconName}`

        const svgAttrs = {
          'width': props.size,
          'height': props.size,
          'viewBox': DEFAULTS.viewBox,
          'fill': DEFAULTS.fill,
          'stroke': props.color,
          'stroke-width': props.strokeWidth,
          'stroke-linecap': DEFAULTS.strokeLinecap,
          'stroke-linejoin': DEFAULTS.strokeLinejoin,
          'class': mergedClass,
          ...restAttrs,
        }

        return h('svg', svgAttrs, renderNodes(iconNode))
      }
    },
  })
}
