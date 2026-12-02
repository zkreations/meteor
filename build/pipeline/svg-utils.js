import { optimize } from 'svgo'
import { toPascalCase } from '../../shared/icon-metadata-schema.js'

export { toPascalCase }

const JSX_ATTR_MAP = {
  'class': 'className',
  'stroke-width': 'strokeWidth',
  'stroke-linecap': 'strokeLinecap',
  'stroke-linejoin': 'strokeLinejoin',
  'fill-rule': 'fillRule',
  'clip-rule': 'clipRule',
}

export function serializeXastNode(el) {
  return {
    tag: el.name,
    attrs: Object.fromEntries(
      Object.entries(el.attributes || {}).map(([k, v]) => {
        const isNumeric = v !== '' && !Number.isNaN(Number(v))
        return [
          k,
          isNumeric
            ? Number(v)
            : v,
        ]
      }),
    ),
    ...(el.children?.length
      ? {
          children: el.children
            .filter(child => child.type === 'element')
            .map(serializeXastNode),
        }
      : {}),
  }
}

export function normalizeSvgContent(rawSvg, iconName, options) {
  const { svgoConfig, defaultSvgAttributes } = options
  let extractedChildren = []

  const plugins = [
    ...(svgoConfig.plugins || []),
    {
      name: 'meteor-normalize-root',
      fn: () => ({
        element: {
          enter(node, parentNode) {
            if (parentNode.type === 'root' && node.name === 'svg') {
              node.attributes = Object.fromEntries(
                Object.entries(defaultSvgAttributes).map(([attr, value]) => [
                  attr,
                  attr === 'class'
                    ? `i i-${iconName}`
                    : value,
                ]),
              )
              extractedChildren = node.children || []
            }
          },
        },
      }),
    },
  ]

  const optimizedSvg = optimize(rawSvg, {
    ...svgoConfig,
    plugins,
  })

  const finalSvg = optimizedSvg.data.trimEnd()
  const nodes = extractedChildren
    .filter(child => child.type === 'element')
    .map(serializeXastNode)

  return {
    finalSvg,
    nodes,
    innerContent: nodes.map(node => nodeToMarkup(node, { selfClosing: true })).join(''),
  }
}

export function jsLiteral(value) {
  if (typeof value === 'string') {
    return JSON.stringify(value)
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }

  if (Array.isArray(value)) {
    return `[${value.map(jsLiteral).join(', ')}]`
  }

  if (value && typeof value === 'object') {
    const entries = Object.entries(value)
      .map(([key, nested]) => `${JSON.stringify(key)}: ${jsLiteral(nested)}`)
      .join(', ')

    return `{ ${entries} }`
  }

  return 'null'
}

export function escapeXmlAttr(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('\'', '&#39;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}

export function nodeToMarkup(node, options = {}) {
  const { selfClosing = false } = options
  const attrs = Object.entries(node.attrs || {})
    .map(([key, value]) => `${key}="${escapeXmlAttr(value)}"`)
    .join(' ')

  const openTag = attrs.length
    ? `<${node.tag} ${attrs}`
    : `<${node.tag}`

  if (!node.children || node.children.length === 0) {
    return selfClosing
      ? `${openTag}/>`
      : `${openTag}></${node.tag}>`
  }

  const children = node.children.map(child => nodeToMarkup(child, options)).join('')
  return `${openTag}>${children}</${node.tag}>`
}

export function normalizeJsxAttrName(name) {
  if (JSX_ATTR_MAP[name]) {
    return JSX_ATTR_MAP[name]
  }
  if (name.includes('-')) {
    return name.replace(/-([a-z])/g, (_, ch) => ch.toUpperCase())
  }
  return name
}

export function normalizeJsxNodes(nodes) {
  return nodes.map((node) => {
    const attrs = Object.fromEntries(
      Object.entries(node.attrs || {}).map(([key, value]) => [
        normalizeJsxAttrName(key),
        value,
      ]),
    )
    return {
      tag: node.tag,
      attrs,
      ...(node.children?.length
        ? {
            children: normalizeJsxNodes(node.children),
          }
        : {}),
    }
  })
}

export function buildNamedExportsIndex(iconNames, extension) {
  const exports = iconNames.map((name) => {
    const componentName = toPascalCase(name)
    return `export { default as ${componentName} } from './icons/${name}.${extension}'`
  })

  return `${exports.join('\n')}\n`
}
