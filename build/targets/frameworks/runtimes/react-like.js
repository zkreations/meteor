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
  xmlns: 'http://www.w3.org/2000/svg',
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
      minimal = false,
      ...rest
    } = props

    const mergedClassName = className
      ? `i i-${iconName} ${className}`
      : `i i-${iconName}`

    if (minimal) {
      return IconRuntime.createElement(
        'svg',
        {
          ref,
          viewBox: DEFAULTS.viewBox,
          className: mergedClassName,
          ...rest,
        },
        ...renderNodes(iconNode),
      )
    }

    return IconRuntime.createElement(
      'svg',
      {
        ref,
        xmlns: DEFAULTS.xmlns,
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
