import type { ParsedSvgPathCommand } from '@meteor-shared/svg-path-parser.js'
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

export interface SegmentGeometry extends SkeletonGeometry {
  id: string
  elementIndex: number
  tag: SkeletonShapeTag
  cmdIndex?: number
  cmd?: string
  dSegment?: string
  start?: Point2D
  end?: Point2D
}

const PATH_COMMAND_LABELS: Readonly<Record<string, string>> = {
  M: 'Move to',
  L: 'Line',
  H: 'Horizontal line',
  V: 'Vertical line',
  C: 'Cubic Bézier',
  S: 'Smooth cubic',
  Q: 'Quadratic Bézier',
  T: 'Smooth quadratic',
  A: 'Arc',
  Z: 'Close path',
}

export function formatSegmentLabel(segment: SegmentGeometry): string {
  if (segment.tag === 'path' && segment.cmd) {
    const upper = segment.cmd.toUpperCase()
    const name = PATH_COMMAND_LABELS[upper] ?? 'Path'
    const isRelative = segment.cmd === segment.cmd.toLowerCase() && upper !== 'Z'
    return `${segment.cmd} · ${name}${isRelative ? ' (rel)' : ''}`
  }

  return `<${segment.tag}>`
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

function formatPathToken(cmd: string, rawParams: readonly string[]): string {
  if (rawParams.length === 0)
    return cmd
  return `${cmd}${rawParams.join(' ')}`
}

function extractCommandGeometry(segment: ParsedSvgPathCommand): SkeletonGeometry {
  const geometry: SkeletonGeometry = {
    anchors: [],
    controls: [],
    handles: [],
  }

  const op = segment.cmd.toUpperCase()
  if (op === 'Z')
    return geometry

  const [sx, sy] = segment.start
  const [ex, ey] = segment.end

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

  if (op === 'C' && segment.resolved?.c1 && segment.resolved?.c2) {
    const [c1x, c1y] = segment.resolved.c1
    const [c2x, c2y] = segment.resolved.c2
    addHandle(sx, sy, c1x, c1y)
    addHandle(ex, ey, c2x, c2y)
    addControl(c1x, c1y)
    addControl(c2x, c2y)
    addAnchor(ex, ey)
    return geometry
  }

  if (op === 'S' && segment.resolved?.c1 && segment.resolved?.c2) {
    const [c1x, c1y] = segment.resolved.c1
    const [c2x, c2y] = segment.resolved.c2
    addHandle(sx, sy, c1x, c1y)
    addHandle(ex, ey, c2x, c2y)
    addControl(c2x, c2y)
    addAnchor(ex, ey)
    return geometry
  }

  if ((op === 'Q' || op === 'T') && segment.resolved?.cp) {
    const [qx, qy] = segment.resolved.cp
    addHandle(sx, sy, qx, qy)
    addHandle(ex, ey, qx, qy)
    addControl(qx, qy)
    addAnchor(ex, ey)
    return geometry
  }

  if (op === 'A') {
    const arc = segment.resolved?.arc
    if (arc && isFinitePoint(arc.rx, arc.ry, arc.rotation, arc.largeArc, arc.sweep, ex, ey)) {
      addAnchor(ex, ey)
    }
    return geometry
  }

  addAnchor(ex, ey)
  return geometry
}

function buildSelfContainedSegment(segment: ParsedSvgPathCommand): string | undefined {
  const op = segment.cmd.toUpperCase()
  const [sx, sy] = segment.start
  const [ex, ey] = segment.end

  if (!isFinitePoint(sx, sy, ex, ey))
    return undefined

  if (op === 'M')
    return undefined

  if (op === 'Z') {
    return sx !== ex || sy !== ey
      ? `M${sx} ${sy}L${ex} ${ey}`
      : undefined
  }

  // S/T reflect the previous command's control point, so expand to C/Q when isolated.
  if (op === 'S' && segment.resolved?.c1 && segment.resolved?.c2) {
    const [c1x, c1y] = segment.resolved.c1
    const [c2x, c2y] = segment.resolved.c2
    return `M${sx} ${sy}C${c1x} ${c1y} ${c2x} ${c2y} ${ex} ${ey}`
  }

  if (op === 'T' && segment.resolved?.cp) {
    const [qx, qy] = segment.resolved.cp
    return `M${sx} ${sy}Q${qx} ${qy} ${ex} ${ey}`
  }

  return `M${sx} ${sy}${formatPathToken(segment.cmd, segment.rawParams)}`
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

  for (const segment of commands) {
    const part = extractCommandGeometry(segment)
    geometry.anchors.push(...part.anchors)
    geometry.controls.push(...part.controls)
    geometry.handles.push(...part.handles)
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

export function extractSvgAnatomy(sourceSvg: SVGElement): SegmentGeometry[] {
  const segments: SegmentGeometry[] = []
  const elements = Array.from(sourceSvg.querySelectorAll(SKELETON_SHAPE_TAGS.join(',')))

  elements.forEach((el, elementIndex) => {
    const tag = el.tagName.toLowerCase() as SkeletonShapeTag

    if (tag === 'path') {
      const d = el.getAttribute('d') || ''
      if (!d)
        return

      let commands: ParsedSvgPathCommand[]
      try {
        commands = parseSvgPath(d, { includeGeometry: true })
      }
      catch {
        return
      }

      commands.forEach((command, cmdIndex) => {
        const part = extractCommandGeometry(command)
        const [sx, sy] = command.start
        const [ex, ey] = command.end

        segments.push({
          id: `el-${elementIndex}-cmd-${cmdIndex}`,
          elementIndex,
          tag: 'path',
          cmdIndex,
          cmd: command.cmd,
          dSegment: buildSelfContainedSegment(command),
          anchors: part.anchors,
          controls: part.controls,
          handles: part.handles,
          start: isFinitePoint(sx, sy)
            ? { x: sx, y: sy }
            : undefined,
          end: isFinitePoint(ex, ey)
            ? { x: ex, y: ey }
            : undefined,
        })
      })
      return
    }

    const primitiveTag = tag as Exclude<SkeletonShapeTag, 'path'>
    segments.push({
      id: `el-${elementIndex}`,
      elementIndex,
      tag: primitiveTag,
      anchors: [],
      controls: [],
      handles: [],
    })
  })

  return segments
}
