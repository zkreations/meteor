import { parseSvgPath } from '@meteor-shared/svg-path-parser.js'

export const SKELETON_SHAPE_TAGS = [
  'path',
  'rect',
  'circle',
  'ellipse',
  'line',
  'polyline',
  'polygon',
] as const

export const SOURCE_IGNORED_ATTRS = new Set<string>([
  'fill',
  'stroke',
  'stroke-width',
  'style',
  '',
])

export type SkeletonShapeTag = (typeof SKELETON_SHAPE_TAGS)[number]

export interface Point2D {
  x: number
  y: number
}

export interface HandleSegment {
  x1: number
  y1: number
  x2: number
  y2: number
}

export interface SkeletonGeometry {
  anchors: Point2D[]
  controls: Point2D[]
  handles: HandleSegment[]
}

export function isFinitePoint(...values: number[]): boolean {
  return values.every(Number.isFinite)
}

export function parseViewBox(svg: SVGElement): [number, number, number, number] {
  const raw = svg
    .getAttribute('viewBox')
    ?.trim()
    .split(/[\s,]+/)
    .map(Number) ?? [0, 0, 24, 24]

  return [
    raw[0] ?? 0,
    raw[1] ?? 0,
    raw[2] ?? 24,
    raw[3] ?? 24,
  ]
}

export function ensureViewBox(svg: SVGElement): void {
  if (svg.getAttribute('viewBox'))
    return
  const width = Number.parseFloat(svg.getAttribute('width') || '24')
  const height = Number.parseFloat(svg.getAttribute('height') || '24')
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`)
}

export function extractPathSkeleton(d: string): SkeletonGeometry {
  const geometry: SkeletonGeometry = {
    anchors: [],
    controls: [],
    handles: [],
  }

  if (!d)
    return geometry

  let commands
  try {
    commands = parseSvgPath(d, { includeGeometry: true })
  }
  catch {
    return geometry
  }

  const addAnchor = (x: number, y: number): void => {
    if (isFinitePoint(x, y))
      geometry.anchors.push({ x, y })
  }

  const addControl = (x: number, y: number): void => {
    if (isFinitePoint(x, y))
      geometry.controls.push({ x, y })
  }

  const addHandle = (x1: number, y1: number, x2: number, y2: number): void => {
    if (isFinitePoint(x1, y1, x2, y2))
      geometry.handles.push({ x1, y1, x2, y2 })
  }

  for (const segment of commands) {
    const op = segment.cmd.toUpperCase()
    if (op === 'Z')
      continue

    const [sx, sy] = segment.start
    const [ex, ey] = segment.end

    if (op === 'C' && segment.resolved?.c1 && segment.resolved?.c2) {
      const [c1x, c1y] = segment.resolved.c1
      const [c2x, c2y] = segment.resolved.c2
      addHandle(sx, sy, c1x, c1y)
      addHandle(ex, ey, c2x, c2y)
      addControl(c1x, c1y)
      addControl(c2x, c2y)
      addAnchor(ex, ey)
      continue
    }

    if (op === 'S' && segment.resolved?.c1 && segment.resolved?.c2) {
      const [c1x, c1y] = segment.resolved.c1
      const [c2x, c2y] = segment.resolved.c2
      addHandle(sx, sy, c1x, c1y)
      addHandle(ex, ey, c2x, c2y)
      addControl(c2x, c2y)
      addAnchor(ex, ey)
      continue
    }

    if ((op === 'Q' || op === 'T') && segment.resolved?.cp) {
      const [qx, qy] = segment.resolved.cp
      addHandle(sx, sy, qx, qy)
      addHandle(ex, ey, qx, qy)
      addControl(qx, qy)
      addAnchor(ex, ey)
      continue
    }

    if (op === 'A') {
      const arc = segment.resolved?.arc
      if (arc && isFinitePoint(arc.rx, arc.ry, arc.rotation, arc.largeArc, arc.sweep, ex, ey)) {
        addAnchor(ex, ey)
      }
      continue
    }

    addAnchor(ex, ey)
  }

  return geometry
}

export function extractSvgPathGeometries(sourceSvg: SVGElement): SkeletonGeometry {
  const merged: SkeletonGeometry = {
    anchors: [],
    controls: [],
    handles: [],
  }

  sourceSvg.querySelectorAll('path').forEach((pathEl) => {
    const part = extractPathSkeleton(pathEl.getAttribute('d') || '')
    merged.anchors.push(...part.anchors)
    merged.controls.push(...part.controls)
    merged.handles.push(...part.handles)
  })

  return merged
}
