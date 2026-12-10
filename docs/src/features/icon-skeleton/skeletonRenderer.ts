import type { SegmentGeometry, SkeletonGeometry, SkeletonShapeTag } from './skeletonGeometry'
import {
  ensureViewBox,
  extractSvgAnatomy,
  extractSvgPathGeometries,
  parseViewBox,
  SKELETON_SHAPE_TAGS,
  SOURCE_IGNORED_ATTRS,
} from './skeletonGeometry'

export const SKELETON_CONFIG = {
  selectors: {
    strokeLayer: '[data-skeleton-stroke-layer]',
    highlightLayer: '[data-skeleton-highlight-layer]',
    traceLayer: '[data-skeleton-trace-layer]',
  },
  output: {
    width: '100%',
    height: '100%',
    preserveAspectRatio: 'xMidYMid meet',
  },
  classes: {
    parent: 'opacity-0 transition-opacity duration-200 ease-out',
    parentVisible: 'opacity-100',
    path: 'stroke-on-surface/40',
    nonPath: 'stroke-brand-active/90',
    handle: 'stroke-on-surface/40',
    node: 'fill-on-surface',
    control: 'fill-surface-container stroke-on-surface/60',
    dimmed: 'opacity-35',
    highlightGroup: 'opacity-0 transition-opacity duration-150 ease-out',
    highlightStroke: 'stroke-brand-active',
    highlightNode: 'fill-brand-active',
    highlightControl: 'fill-surface stroke-brand-active',
  },
  scale: {
    anchorRadius: 0.018,
    controlRadius: 0.016,
    pathStroke: 0.01,
    handleWidth: 0.01,
    controlStrokeFactor: 0.7,
    hitStrokeFactor: 8,
    highlightStrokeFactor: 2.5,
    highlightRadiusFactor: 1.5,
    highlightHandleFactor: 1.4,
    highlightControlStrokeFactor: 1.3,
    highlightStartAnchorFactor: 1.2,
  },
} as const

type NumberLike = string | number
type SvgTagName = keyof SVGElementTagNameMap

export interface ScaleMetrics {
  pathStrokeWidth: number
  anchorRadius: number
  controlRadius: number
  handleWidth: number
  controlStrokeWidth: number
  hitStrokeWidth: number
  highlightStrokeWidth: number
  highlightAnchorRadius: number
  highlightControlRadius: number
}

export interface RenderSkeletonOptions {
  interactive?: boolean
  hasHighlightLayer?: boolean
  segments?: readonly SegmentGeometry[]
}

export interface TraceStrokeItem {
  segmentId: string
  element: SVGElement
  length: number
  dashLength: number
}

function escapeAttrValue(value: string): string {
  return typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
    ? CSS.escape(value)
    : value.replace(/["\\]/g, '\\$&')
}

export function getScaleMetrics(scale: number): ScaleMetrics {
  const pathStrokeWidth = scale * SKELETON_CONFIG.scale.pathStroke
  const anchorRadius = scale * SKELETON_CONFIG.scale.anchorRadius
  const controlRadius = scale * SKELETON_CONFIG.scale.controlRadius
  const handleWidth = scale * SKELETON_CONFIG.scale.handleWidth

  return {
    pathStrokeWidth,
    anchorRadius,
    controlRadius,
    handleWidth,
    controlStrokeWidth: handleWidth * SKELETON_CONFIG.scale.controlStrokeFactor,
    hitStrokeWidth: pathStrokeWidth * SKELETON_CONFIG.scale.hitStrokeFactor,
    highlightStrokeWidth: pathStrokeWidth * SKELETON_CONFIG.scale.highlightStrokeFactor,
    highlightAnchorRadius: anchorRadius * SKELETON_CONFIG.scale.highlightRadiusFactor,
    highlightControlRadius: controlRadius * SKELETON_CONFIG.scale.highlightRadiusFactor,
  }
}

function setSvgAttrs(el: Element, attrs: Record<string, NumberLike>): void {
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, String(value))
  }
}

function createSvgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs?: Record<string, NumberLike>,
): SVGElementTagNameMap[K] {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag)
  if (attrs)
    setSvgAttrs(el, attrs)
  return el
}

function copyShape(
  source: Element,
  tag: SvgTagName,
  targetLayer: SVGGElement,
  className?: string,
  segmentId?: string,
): void {
  const copy = createSvgEl(tag)

  for (const { name, value } of Array.from(source.attributes)) {
    if (!SOURCE_IGNORED_ATTRS.has(name))
      copy.setAttribute(name, value)
  }

  if (className)
    copy.setAttribute('class', className)
  if (segmentId)
    copy.setAttribute('data-segment-id', segmentId)

  targetLayer.appendChild(copy)
}

function copySourceShapes(
  sourceSvg: SVGElement,
  layer: SVGGElement,
  markPrimitives: boolean,
): void {
  const elements = Array.from(sourceSvg.querySelectorAll(SKELETON_SHAPE_TAGS.join(',')))
  elements.forEach((el, elementIndex) => {
    const tag = el.tagName.toLowerCase() as SkeletonShapeTag
    const className = tag === 'path'
      ? undefined
      : SKELETON_CONFIG.classes.nonPath
    const segmentId = markPrimitives && tag !== 'path'
      ? `el-${elementIndex}`
      : undefined

    copyShape(el, tag, layer, className, segmentId)
  })
}

function cloneSegmentShape(
  segment: SegmentGeometry,
  strokeLayer: SVGGElement,
  attrs: Record<string, NumberLike>,
  preserveSegmentId = false,
): SVGElement | null {
  if (segment.dSegment) {
    return createSvgEl('path', {
      'd': segment.dSegment,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      ...(preserveSegmentId
        ? { 'data-segment-id': segment.id }
        : {}),
      ...attrs,
    })
  }

  if (segment.tag !== 'path') {
    const selector = `[data-segment-id="${escapeAttrValue(segment.id)}"]`
    const sourceShape = strokeLayer.querySelector(selector)
    if (!sourceShape)
      return null

    const clone = sourceShape.cloneNode(false) as SVGElement
    if (!preserveSegmentId)
      clone.removeAttribute('data-segment-id')
    setSvgAttrs(clone, attrs)
    return clone
  }

  return null
}

function getHighlightAttrs(strokeWidth: number): Record<string, NumberLike> {
  return {
    'fill': 'none',
    'class': SKELETON_CONFIG.classes.highlightStroke,
    'stroke-width': strokeWidth,
  }
}

function populateHighlightLayer(
  highlightLayer: SVGGElement,
  strokeLayer: SVGGElement,
  segments: readonly SegmentGeometry[],
  metrics: ScaleMetrics,
): void {
  const highlightStrokeAttrs = getHighlightAttrs(metrics.highlightStrokeWidth)
  const highlightControlStroke = metrics.controlStrokeWidth * SKELETON_CONFIG.scale.highlightControlStrokeFactor

  for (const segment of segments) {
    const group = createSvgEl('g', {
      'data-highlight-segment': segment.id,
      'class': SKELETON_CONFIG.classes.highlightGroup,
    })

    const shape = cloneSegmentShape(segment, strokeLayer, highlightStrokeAttrs)
    if (shape)
      group.appendChild(shape)

    for (const handle of segment.handles) {
      group.appendChild(
        createSvgEl('line', {
          'x1': handle.x1,
          'y1': handle.y1,
          'x2': handle.x2,
          'y2': handle.y2,
          'class': SKELETON_CONFIG.classes.highlightStroke,
          'stroke-width': metrics.handleWidth * SKELETON_CONFIG.scale.highlightHandleFactor,
        }),
      )
    }

    for (const control of segment.controls) {
      group.appendChild(
        createSvgEl('circle', {
          'cx': control.x,
          'cy': control.y,
          'r': metrics.highlightControlRadius,
          'class': SKELETON_CONFIG.classes.highlightControl,
          'stroke-width': highlightControlStroke,
        }),
      )
    }

    const highlightAnchors = segment.anchors.length > 0
      ? segment.anchors
      : segment.cmd?.toUpperCase() === 'Z' && segment.end
        ? [segment.end]
        : []

    for (const anchor of highlightAnchors) {
      group.appendChild(
        createSvgEl('circle', {
          cx: anchor.x,
          cy: anchor.y,
          r: metrics.highlightAnchorRadius,
          class: SKELETON_CONFIG.classes.highlightNode,
        }),
      )
    }

    if (segment.start && segment.cmd?.toUpperCase() !== 'M') {
      group.appendChild(
        createSvgEl('circle', {
          'cx': segment.start.x,
          'cy': segment.start.y,
          'r': metrics.anchorRadius * SKELETON_CONFIG.scale.highlightStartAnchorFactor,
          'class': SKELETON_CONFIG.classes.highlightControl,
          'stroke-width': highlightControlStroke,
        }),
      )
    }

    highlightLayer.appendChild(group)
  }
}

function renderGeometryOverlays(
  entries: readonly (SkeletonGeometry & { id?: string })[],
  handleLayer: SVGGElement,
  nodeLayer: SVGGElement,
  metrics: ScaleMetrics,
  interactive: boolean,
): void {
  for (const entry of entries) {
    const segAttr = interactive && entry.id
      ? { 'data-segment-id': entry.id }
      : undefined

    for (const handle of entry.handles) {
      handleLayer.appendChild(
        createSvgEl('line', {
          'x1': handle.x1,
          'y1': handle.y1,
          'x2': handle.x2,
          'y2': handle.y2,
          'class': SKELETON_CONFIG.classes.handle,
          'stroke-width': metrics.handleWidth,
          ...segAttr,
        }),
      )
    }

    for (const control of entry.controls) {
      nodeLayer.appendChild(
        createSvgEl('circle', {
          'cx': control.x,
          'cy': control.y,
          'r': metrics.controlRadius,
          'class': SKELETON_CONFIG.classes.control,
          'stroke-width': metrics.controlStrokeWidth,
          ...segAttr,
        }),
      )
    }

    for (const anchor of entry.anchors) {
      nodeLayer.appendChild(
        createSvgEl('circle', {
          cx: anchor.x,
          cy: anchor.y,
          r: metrics.anchorRadius,
          class: SKELETON_CONFIG.classes.node,
          ...segAttr,
        }),
      )
    }
  }
}

function createHitLayer(
  strokeLayer: SVGGElement,
  segments: readonly SegmentGeometry[],
  metrics: ScaleMetrics,
): SVGGElement {
  const hitLayer = createSvgEl('g', {
    'data-skeleton-hit-layer': '',
  })
  const hitAttrs: Record<string, NumberLike> = {
    'fill': 'none',
    'stroke': 'transparent',
    'stroke-width': metrics.hitStrokeWidth,
    'class': 'cursor-pointer pointer-events-auto',
  }

  for (const segment of segments) {
    const hitShape = cloneSegmentShape(segment, strokeLayer, hitAttrs, true)
    if (hitShape)
      hitLayer.appendChild(hitShape)
  }

  return hitLayer
}

export function highlightSkeletonSegment(
  svg: SVGSVGElement,
  segmentId: string | null,
): void {
  const highlightLayer = svg.querySelector<SVGGElement>(SKELETON_CONFIG.selectors.highlightLayer)
  const strokeLayer = svg.querySelector<SVGGElement>(SKELETON_CONFIG.selectors.strokeLayer)
  if (!highlightLayer)
    return

  let matched = false
  highlightLayer.querySelectorAll<SVGGElement>('[data-highlight-segment]').forEach((group) => {
    const isMatch = Boolean(segmentId && group.getAttribute('data-highlight-segment') === segmentId)
    if (isMatch)
      matched = true
    group.classList.toggle('opacity-100', isMatch)
    group.classList.toggle('opacity-0', !isMatch)
  })

  strokeLayer?.classList.toggle(SKELETON_CONFIG.classes.dimmed, matched)
}

export function buildTraceStrokes(
  svg: SVGSVGElement,
  segments: readonly SegmentGeometry[],
): TraceStrokeItem[] {
  const traceLayer = svg.querySelector<SVGGElement>(SKELETON_CONFIG.selectors.traceLayer)
  const strokeLayer = svg.querySelector<SVGGElement>(SKELETON_CONFIG.selectors.strokeLayer)
  if (!traceLayer || !strokeLayer)
    return []

  traceLayer.replaceChildren()

  const [, , vbW, vbH] = parseViewBox(svg)
  const metrics = getScaleMetrics(Math.max(vbW, vbH))
  const traceAttrs = getHighlightAttrs(metrics.highlightStrokeWidth)
  const items: TraceStrokeItem[] = []

  for (const segment of segments) {
    const shape = cloneSegmentShape(segment, strokeLayer, traceAttrs)
    if (!shape)
      continue

    traceLayer.appendChild(shape)

    let length = 0
    if (typeof (shape as SVGGeometryElement).getTotalLength === 'function') {
      const measured = (shape as SVGGeometryElement).getTotalLength()
      if (Number.isFinite(measured) && measured > 0) {
        length = measured
      }
    }

    if (length <= 0) {
      shape.setAttribute('pathLength', '1')
      length = 1
    }

    const dashLength = shape.hasAttribute('pathLength')
      ? 1.05
      : length + 1.5

    shape.style.strokeDasharray = String(dashLength)
    shape.style.strokeDashoffset = String(dashLength)
    shape.style.opacity = '0'

    items.push({
      segmentId: segment.id,
      element: shape,
      length,
      dashLength,
    })
  }

  return items
}

export function renderSkeletonSvg(
  sourceSvg: SVGElement,
  options: RenderSkeletonOptions = {},
): SVGSVGElement {
  ensureViewBox(sourceSvg)
  const [vbMinX, vbMinY, vbW, vbH] = parseViewBox(sourceSvg)
  const metrics = getScaleMetrics(Math.max(vbW, vbH))
  const interactive = Boolean(options.interactive)
  const hasHighlightLayer = interactive || Boolean(options.hasHighlightLayer)

  const svg = createSvgEl('svg', {
    class: SKELETON_CONFIG.classes.parent,
    viewBox: `${vbMinX} ${vbMinY} ${vbW} ${vbH}`,
    width: SKELETON_CONFIG.output.width,
    height: SKELETON_CONFIG.output.height,
    preserveAspectRatio: SKELETON_CONFIG.output.preserveAspectRatio,
    overflow: 'visible',
  })

  const strokeLayer = createSvgEl('g', {
    'data-skeleton-stroke-layer': '',
    'fill': 'none',
    'class': `${SKELETON_CONFIG.classes.path} transition-opacity duration-150 ease-out`,
    'stroke-width': metrics.pathStrokeWidth,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  })
  copySourceShapes(sourceSvg, strokeLayer, hasHighlightLayer)
  svg.appendChild(strokeLayer)

  const handleLayer = createSvgEl('g')
  const nodeLayer = createSvgEl('g')

  if (hasHighlightLayer) {
    const segments = options.segments ?? extractSvgAnatomy(sourceSvg)
    const highlightLayer = createSvgEl('g', {
      'data-skeleton-highlight-layer': '',
      'class': 'pointer-events-none',
    })
    const traceLayer = createSvgEl('g', {
      'data-skeleton-trace-layer': '',
      'class': 'pointer-events-none opacity-0 transition-opacity duration-200 ease-out',
    })

    populateHighlightLayer(highlightLayer, strokeLayer, segments, metrics)
    renderGeometryOverlays(segments, handleLayer, nodeLayer, metrics, interactive)

    svg.appendChild(highlightLayer)
    svg.appendChild(traceLayer)
    svg.appendChild(handleLayer)
    svg.appendChild(nodeLayer)

    if (interactive) {
      nodeLayer.classList.add('pointer-events-auto', 'cursor-pointer')
      svg.appendChild(createHitLayer(strokeLayer, segments, metrics))
    }

    return svg
  }

  renderGeometryOverlays([
    extractSvgPathGeometries(sourceSvg),
  ], handleLayer, nodeLayer, metrics, false)
  svg.appendChild(handleLayer)
  svg.appendChild(nodeLayer)
  return svg
}
