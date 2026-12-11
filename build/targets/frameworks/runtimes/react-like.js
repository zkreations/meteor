import * as IconRuntime from '__RUNTIME_IMPORT__'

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
  return nodes.map((node, index) => {
    const children = node.children
      ? renderNodes(node.children)
      : []
    return IconRuntime.createElement(
      node.tag,
      {
        key: `${node.tag}-${index}`,
        ...(node.attrs || {}),
      },
      ...children,
    )
  })
}

export function createIcon(iconName, iconNode) {
  const component = IconRuntime.forwardRef((props, ref) => {
    const {
      size = DEFAULTS.size,
      strokeWidth = DEFAULTS.strokeWidth,
      color = DEFAULTS.color,
      className,
      class: classProp,
      ...rest
    } = props

    const extraClass = [className, classProp].filter(Boolean).join(' ')
    const mergedClassName = extraClass
      ? `i i-${iconName} ${extraClass}`
      : `i i-${iconName}`

    return IconRuntime.createElement(
      'svg',
      {
        ref,
        width: size,
        height: size,
        viewBox: DEFAULTS.viewBox,
        fill: DEFAULTS.fill,
        stroke: color,
        strokeWidth,
        strokeLinecap: DEFAULTS.strokeLinecap,
        strokeLinejoin: DEFAULTS.strokeLinejoin,
        className: mergedClassName,
        ...rest,
      },
      ...renderNodes(iconNode),
    )
  })

  component.displayName = iconName
  return component
}
