export function buildReactLikeCreateIconSource(runtimeImport) {
  return `import * as IconRuntime from '${runtimeImport}'

const ATTR_MAP = {
  class: 'className',
  'stroke-width': 'strokeWidth',
  'stroke-linecap': 'strokeLinecap',
  'stroke-linejoin': 'strokeLinejoin',
  'fill-rule': 'fillRule',
  'clip-rule': 'clipRule',
}

function normalizeAttrName(name) {
  if (ATTR_MAP[name]) {
    return ATTR_MAP[name]
  }

  if (name.includes('-')) {
    return name.replace(/-([a-z])/g, (_, c) => c.toUpperCase())
  }

  return name
}

function normalizeNodes(nodes) {
  return nodes.map((node, index) => {
    const attrs = {}
    for (const [key, value] of Object.entries(node.attrs || {})) {
      attrs[normalizeAttrName(key)] = value
    }

    return {
      tag: node.tag,
      props: { key: node.tag + '-' + index, ...attrs },
      children: node.children ? normalizeNodes(node.children) : [],
    }
  })
}

function renderPreparedNodes(nodes) {
  return nodes.map(node =>
    IconRuntime.createElement(
      node.tag,
      node.props,
      ...renderPreparedNodes(node.children),
    ),
  )
}

export function createIcon(iconName, iconNode) {
  const preparedNodes = normalizeNodes(iconNode)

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
        ...renderPreparedNodes(preparedNodes),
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
      ...renderPreparedNodes(preparedNodes),
    )
  })

  component.displayName = iconName
  return component
}
`
}
