const SVG_NS = 'http://www.w3.org/2000/svg'

/* __DEFAULT_ATTRS_START__ */
const DEFAULT_ATTRS = {
  'width': 24,
  'height': 24,
  'viewBox': '0 0 24 24',
  'fill': 'none',
  'stroke': 'currentColor',
  'stroke-width': 2,
  'stroke-linecap': 'round',
  'stroke-linejoin': 'round',
}
/* __DEFAULT_ATTRS_END__ */

const PRESERVED_CAMEL_ATTRS = new Set(['viewBox', 'preserveAspectRatio'])

function normalizeAttrName(name) {
  if (name === 'className') {
    return 'class'
  }

  if (PRESERVED_CAMEL_ATTRS.has(name) || name.includes('-') || !/[A-Z]/.test(name)) {
    return name
  }

  return name.replace(/[A-Z]/g, ch => `-${ch.toLowerCase()}`)
}

function normalizeAttrs(attrs) {
  const normalized = {}

  for (const [key, value] of Object.entries(attrs || {})) {
    if (value !== undefined && value !== null && value !== false) {
      normalized[normalizeAttrName(key)] = value
    }
  }

  return normalized
}

function toKebabCase(value) {
  return String(value)
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/_/g, '-')
    .toLowerCase()
}

function getIconNodes(value) {
  if (Array.isArray(value)) {
    return value
  }

  if (value && Array.isArray(value.nodes)) {
    return value.nodes
  }

  return null
}

function normalizeIcons(input) {
  const normalized = {}

  for (const [name, iconData] of Object.entries(input || {})) {
    const nodes = getIconNodes(iconData)

    if (!nodes) {
      continue
    }

    const normalizedName = name.includes('-')
      ? name
      : toKebabCase(name)
    normalized[normalizedName] = nodes
  }

  return normalized
}

function createNode(node) {
  const element = document.createElementNS(SVG_NS, node.tag)

  for (const [attr, value] of Object.entries(node.attrs || {})) {
    element.setAttribute(attr, String(value))
  }

  for (const childNode of node.children || []) {
    element.appendChild(createNode(childNode))
  }

  return element
}

function createSvgElement(iconName, nodes, attrs, elementAttrs, minimal = false) {
  const svg = document.createElementNS(SVG_NS, 'svg')
  const baseAttrs = minimal
    ? { viewBox: DEFAULT_ATTRS.viewBox }
    : DEFAULT_ATTRS
  const normalizedAttrs = normalizeAttrs(attrs)
  const normalizedElementAttrs = normalizeAttrs(elementAttrs)
  const merged = {
    ...baseAttrs,
    ...normalizedAttrs,
    ...normalizedElementAttrs,
  }
  const extraClassName = [normalizedAttrs.class, normalizedElementAttrs.class].filter(Boolean).join(' ')
  const className = extraClassName
    ? `i i-${iconName} ${extraClassName}`
    : `i i-${iconName}`

  delete merged.class

  for (const [attr, value] of Object.entries(merged)) {
    svg.setAttribute(attr, String(value))
  }

  svg.setAttribute('class', className)

  for (const node of nodes) {
    svg.appendChild(createNode(node))
  }

  return svg
}

export function createIcons(options = {}) {
  const {
    icons: iconSet,
    nameAttr = 'data-i',
    attrs = {},
    minimal = false,
    root,
  } = options

  if (!iconSet || typeof iconSet !== 'object') {
    throw new Error('[meteor-icons] createIcons({ icons }) requires an `icons` map in ESM.')
  }

  const targetRoot = root ?? (typeof document !== 'undefined'
    ? document
    : null)
  if (!targetRoot) {
    return
  }

  const iconMap = normalizeIcons(iconSet)
  const nodes = targetRoot.querySelectorAll(`[${nameAttr}]`)

  for (const node of nodes) {
    const iconName = node.getAttribute(nameAttr)
    const iconNodes = iconMap[iconName]

    if (!iconNodes) {
      continue
    }

    let isMinimal = Boolean(minimal)
    const inheritedAttrs = {}

    for (const attr of Array.from(node.attributes)) {
      if (attr.name === 'data-i-minimal') {
        isMinimal = attr.value !== 'false'
        continue
      }
      if (attr.name !== nameAttr) {
        inheritedAttrs[attr.name] = attr.value
      }
    }

    const svg = createSvgElement(iconName, iconNodes, attrs, inheritedAttrs, isMinimal)
    node.replaceWith(svg)
  }
}
