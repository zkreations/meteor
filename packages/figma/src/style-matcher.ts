export interface StyleableNode {
  type?: string
  fills?: unknown
  strokes?: unknown
  strokeWeight?: unknown
  effects?: unknown
  children?: readonly StyleableNode[]
  parent?: StyleableNode | null
}

export interface MatchedStyle {
  strokes: Record<string, unknown>[] | null
  strokeWeight: number | null
  fills: Record<string, unknown>[] | null
  effects: Record<string, unknown>[] | null
}

function isNonEmptyArray(value: unknown): value is Record<string, unknown>[] {
  return Array.isArray(value) && value.length > 0
}

function cloneItems(items: readonly Record<string, unknown>[]): Record<string, unknown>[] {
  return items.map(item => ({ ...item }))
}

function findStrokedNode(node: StyleableNode): StyleableNode | null {
  if (isNonEmptyArray(node.strokes)) {
    return node
  }
  if (!node.children) {
    return null
  }
  for (const child of node.children) {
    const match = findStrokedNode(child)
    if (match) {
      return match
    }
  }
  return null
}

const CONTAINER_TYPES = new Set([
  'FRAME',
  'COMPONENT',
  'COMPONENT_SET',
  'INSTANCE',
  'GROUP',
  'SECTION',
])

function findFills(node: StyleableNode): Record<string, unknown>[] | null {
  const hasChildren = Boolean(node.children && node.children.length > 0)

  if (hasChildren && !isNonEmptyArray(node.strokes)) {
    for (const child of node.children!) {
      const childFills = findFills(child)
      if (childFills) {
        return childFills
      }
    }
  }

  // Empty containers (e.g. a dark artboard/card) hold background fills, not icon fills.
  if (node.type && CONTAINER_TYPES.has(node.type) && !isNonEmptyArray(node.strokes)) {
    return null
  }

  if (isNonEmptyArray(node.fills)) {
    return cloneItems(node.fills)
  }

  if (hasChildren) {
    for (const child of node.children!) {
      const childFills = findFills(child)
      if (childFills) {
        return childFills
      }
    }
  }

  return null
}

function findEffects(node: StyleableNode): Record<string, unknown>[] | null {
  if (isNonEmptyArray(node.effects)) {
    return cloneItems(node.effects)
  }
  if (!node.children) {
    return null
  }
  for (const child of node.children) {
    const match = findEffects(child)
    if (match) {
      return match
    }
  }
  return null
}

export function extractSelectionStyle(node: StyleableNode): MatchedStyle {
  const stroked = findStrokedNode(node)
  const strokes = stroked && isNonEmptyArray(stroked.strokes)
    ? cloneItems(stroked.strokes)
    : null

  let strokeWeight: number | null = null
  if (stroked && typeof stroked.strokeWeight === 'number') {
    strokeWeight = stroked.strokeWeight
  }
  else if (typeof node.strokeWeight === 'number' && strokes) {
    strokeWeight = node.strokeWeight
  }

  return {
    strokes,
    strokeWeight,
    fills: findFills(node),
    effects: findEffects(node),
  }
}

function applyToDescendants(nodes: readonly StyleableNode[], style: MatchedStyle): void {
  for (const child of nodes) {
    if (style.strokes?.length) {
      child.strokes = cloneItems(style.strokes)
    }
    else if (style.fills?.length && isNonEmptyArray(child.strokes)) {
      child.strokes = cloneItems(style.fills)
    }

    if (style.strokeWeight !== null && 'strokeWeight' in child) {
      child.strokeWeight = style.strokeWeight
    }

    if (style.fills?.length && isNonEmptyArray(child.fills)) {
      child.fills = cloneItems(style.fills)
    }

    if (child.children?.length) {
      applyToDescendants(child.children, style)
    }
  }
}

function linearizeChannel(channel: number): number {
  return channel <= 0.03928
    ? channel / 12.92
    : ((channel + 0.055) / 1.055) ** 2.4
}

function getRelativeLuminance(r: number, g: number, b: number): number {
  return 0.2126 * linearizeChannel(r) + 0.7152 * linearizeChannel(g) + 0.0722 * linearizeChannel(b)
}

function findFirstVisibleSolidColor(fills: unknown): { r: number, g: number, b: number } | null {
  if (!isNonEmptyArray(fills)) {
    return null
  }
  for (const paint of fills) {
    if (paint.type !== 'SOLID' || paint.visible === false) {
      continue
    }
    const opacity = typeof paint.opacity === 'number'
      ? paint.opacity
      : 1
    if (opacity < 0.1) {
      continue
    }
    const color = paint.color as { r?: unknown, g?: unknown, b?: unknown } | undefined
    if (color && typeof color.r === 'number' && typeof color.g === 'number' && typeof color.b === 'number') {
      return { r: color.r, g: color.g, b: color.b }
    }
  }
  return null
}

/**
 * Resolves '#ffffff' or '#000000' based on the nearest container's solid fill,
 * stopping before PAGE/DOCUMENT so the editor's dark canvas never overrides artboard contrast.
 */
export function resolveContainerContrastColor(node: StyleableNode | null | undefined): '#000000' | '#ffffff' {
  let current: StyleableNode | null | undefined = node
  while (current && current.type !== 'PAGE' && current.type !== 'DOCUMENT') {
    const rgb = findFirstVisibleSolidColor(current.fills)
    if (rgb) {
      return getRelativeLuminance(rgb.r, rgb.g, rgb.b) < 0.179
        ? '#ffffff'
        : '#000000'
    }
    current = current.parent
  }
  return '#000000'
}

export function applyMatchedStyle(frame: StyleableNode, style: MatchedStyle): void {
  if (style.effects?.length) {
    frame.effects = cloneItems(style.effects)
  }

  if (frame.children?.length) {
    applyToDescendants(frame.children, style)
  }
}
