export function buildReactLikeCreateIconSource(runtimeImport) {
  return `import * as IconRuntime from '${runtimeImport}'

function renderNodes(nodes) {
  return nodes.map((node, index) => {
    const children = node.children ? renderNodes(node.children) : []
    return IconRuntime.createElement(
      node.tag,
      { key: node.tag + '-' + index, ...(node.attrs || {}) },
      ...children,
    )
  })
}

export function createIcon(iconName, iconNode) {
  const component = IconRuntime.forwardRef(function MeteorIcon(props, ref) {
    const {
      size = 24,
      strokeWidth = 2,
      color = 'currentColor',
      className,
      minimal = false,
      ...rest
    } = props

    const mergedClassName = className
      ? 'i i-' + iconName + ' ' + className
      : 'i i-' + iconName

    if (minimal) {
      return IconRuntime.createElement(
        'svg',
        {
          ref,
          viewBox: '0 0 24 24',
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
        xmlns: 'http://www.w3.org/2000/svg',
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: color,
        strokeWidth,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        className: mergedClassName,
        ...rest,
      },
      ...renderNodes(iconNode),
    )
  })

  component.displayName = iconName
  return component
}
`
}
