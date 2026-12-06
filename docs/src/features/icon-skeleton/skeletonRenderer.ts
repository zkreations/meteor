import type { SkeletonShapeTag } from './skeletonGeometry'
import {
  ensureViewBox,
  extractSvgPathGeometries,
  parseViewBox,
  SKELETON_SHAPE_TAGS,
  SOURCE_IGNORED_ATTRS,
} from './skeletonGeometry'

export const SKELETON_CONFIG = {
  selectors: {
    renderZone: '.render-zone',
    sourceSlotSvg: '.source-slot',
  },
  random: {
    useCandidates: true as boolean,
    candidates: [
      'astro',
      'broom',
      'brush',
      'bullhorn',
      'carrot',
      'claude',
      'claude-code',
      'discord',
      'dribbble',
      'eye',
      'figma',
      'gamepad-modern',
      'gear',
      'github',
      'github-copilot',
      'gumroad',
      'language',
      'laravel',
      'meteor',
      'microchip',
      'newspaper',
      'openai',
      'paypal',
      'preact',
      'shrimp',
      'solidjs',
      'sticker',
      'svelte',
      'tiktok',
      'twitch',
      'visual-studio-code',
      'vk',
    ],
  },
  output: {
    width: '100%',
    height: '100%',
    preserveAspectRatio: 'xMidYMid meet',
  },
  classes: {
    parent: 'opacity-0 transition-opacity duration-1000',
    parentVisible: 'opacity-100',
    path: 'stroke-on-surface/40',
    nonPath: 'stroke-brand-active/90',
    handle: 'stroke-on-surface/40',
    node: 'fill-on-surface',
    control: 'fill-surface-container stroke-on-surface/60',
  },
  scale: {
    anchorRadius: 0.018,
    controlRadius: 0.016,
    pathStroke: 0.01,
    handleWidth: 0.01,
    controlStrokeFactor: 0.7,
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
}

export function getScaleMetrics(scale: number): ScaleMetrics {
  return {
    pathStrokeWidth: scale * SKELETON_CONFIG.scale.pathStroke,
    anchorRadius: scale * SKELETON_CONFIG.scale.anchorRadius,
    controlRadius: scale * SKELETON_CONFIG.scale.controlRadius,
    handleWidth: scale * SKELETON_CONFIG.scale.handleWidth,
    controlStrokeWidth: scale * SKELETON_CONFIG.scale.handleWidth * SKELETON_CONFIG.scale.controlStrokeFactor,
  }
}

function createSvgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs?: Record<string, NumberLike>,
): SVGElementTagNameMap[K] {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag)
  el.setAttribute('xmlns', 'http://www.w3.org/2000/svg')

  if (attrs) {
    for (const [key, value] of Object.entries(attrs)) {
      el.setAttribute(key, String(value))
    }
  }
  return el
}

function copyShape(source: Element, tag: SvgTagName, targetLayer: SVGGElement, className?: string): void {
  const copy = createSvgEl(tag)

  for (const { name, value } of Array.from(source.attributes)) {
    if (!SOURCE_IGNORED_ATTRS.has(name))
      copy.setAttribute(name, value)
  }

  if (className) {
    copy.setAttribute('class', className)
  }

  targetLayer.appendChild(copy)
}

function copySourceShapes(sourceSvg: SVGElement, layer: SVGGElement): void {
  SKELETON_SHAPE_TAGS.forEach((tag: SkeletonShapeTag) => {
    const className = tag === 'path'
      ? undefined
      : SKELETON_CONFIG.classes.nonPath
    sourceSvg
      .querySelectorAll(tag)
      .forEach(el => copyShape(el, tag, layer, className))
  })
}

export function renderSkeletonSvg(sourceSvg: SVGElement): SVGSVGElement {
  ensureViewBox(sourceSvg)
  const [vbMinX, vbMinY, vbW, vbH] = parseViewBox(sourceSvg)
  const metrics = getScaleMetrics(Math.max(vbW, vbH))

  const svg = createSvgEl('svg', {
    class: SKELETON_CONFIG.classes.parent,
    viewBox: `${vbMinX} ${vbMinY} ${vbW} ${vbH}`,
    width: SKELETON_CONFIG.output.width,
    height: SKELETON_CONFIG.output.height,
    preserveAspectRatio: SKELETON_CONFIG.output.preserveAspectRatio,
    overflow: 'visible',
  })

  const strokeLayer = createSvgEl('g', {
    'fill': 'none',
    'class': SKELETON_CONFIG.classes.path,
    'stroke-width': metrics.pathStrokeWidth,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  })
  copySourceShapes(sourceSvg, strokeLayer)
  svg.appendChild(strokeLayer)

  const handleLayer = createSvgEl('g')
  const nodeLayer = createSvgEl('g')
  const geometry = extractSvgPathGeometries(sourceSvg)

  for (const handle of geometry.handles) {
    handleLayer.appendChild(
      createSvgEl('line', {
        'x1': handle.x1,
        'y1': handle.y1,
        'x2': handle.x2,
        'y2': handle.y2,
        'class': SKELETON_CONFIG.classes.handle,
        'stroke-width': metrics.handleWidth,
      }),
    )
  }

  for (const control of geometry.controls) {
    nodeLayer.appendChild(
      createSvgEl('circle', {
        'cx': control.x,
        'cy': control.y,
        'r': metrics.controlRadius,
        'class': SKELETON_CONFIG.classes.control,
        'stroke-width': metrics.controlStrokeWidth,
      }),
    )
  }

  for (const anchor of geometry.anchors) {
    nodeLayer.appendChild(
      createSvgEl('circle', {
        cx: anchor.x,
        cy: anchor.y,
        r: metrics.anchorRadius,
        class: SKELETON_CONFIG.classes.node,
      }),
    )
  }

  svg.appendChild(handleLayer)
  svg.appendChild(nodeLayer)
  return svg
}
