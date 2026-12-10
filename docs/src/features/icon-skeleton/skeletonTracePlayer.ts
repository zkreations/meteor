import type { SegmentGeometry } from './skeletonGeometry'
import { buildTraceStrokes, SKELETON_CONFIG } from './skeletonRenderer'

export type TraceStepCallback = (segmentId: string | null, index: number, finished: boolean) => void

export interface TracePlayerHost {
  getSvg: () => SVGSVGElement | null
  getSegments: () => readonly SegmentGeometry[]
  isPreviewMode: () => boolean
  setSkeletonVisible: (visible: boolean) => void
  setPreviewAttr: (active: boolean) => void
  setPlayingState: (playing: boolean) => void
  clearHighlight: () => void
  applyHighlight: (segmentId: string | null) => void
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function easeTimeAtFraction(u: number): number {
  const clamped = Math.min(1, Math.max(0, u))
  return Math.acos(1 - 2 * clamped) / Math.PI
}

function getSegmentEasing(index: number, total: number): string {
  if (total === 1)
    return 'cubic-bezier(0.45, 0, 0.15, 1)'
  if (index === 0)
    return 'cubic-bezier(0.4, 0, 1, 1)'
  if (index === total - 1)
    return 'cubic-bezier(0, 0, 0.2, 1)'
  return 'linear'
}

export class SkeletonTracePlayer {
  private readonly host: TracePlayerHost
  private isPlaying = false
  private traceRunId = 0
  private activeAnimation: Animation | null = null
  private traceTimeout: ReturnType<typeof setTimeout> | null = null
  private cleanupTimeout: ReturnType<typeof setTimeout> | null = null
  private traceIndex = -1

  constructor(host: TracePlayerHost) {
    this.host = host
  }

  public isPlayingTrace(): boolean {
    return this.isPlaying
  }

  public resetIndex(): void {
    this.traceIndex = -1
  }

  private clearTimers(): void {
    if (this.traceTimeout !== null) {
      clearTimeout(this.traceTimeout)
      this.traceTimeout = null
    }
    if (this.cleanupTimeout !== null) {
      clearTimeout(this.cleanupTimeout)
      this.cleanupTimeout = null
    }
  }

  private resetTraceLayers(restorePreview: boolean): void {
    const svg = this.host.getSvg()
    const traceLayer = svg?.querySelector<SVGGElement>(SKELETON_CONFIG.selectors.traceLayer)
    const strokeLayer = svg?.querySelector<SVGGElement>(SKELETON_CONFIG.selectors.strokeLayer)

    traceLayer?.classList.remove('opacity-100')
    traceLayer?.classList.add('opacity-0')
    traceLayer?.replaceChildren()
    strokeLayer?.classList.remove(SKELETON_CONFIG.classes.dimmed)

    if (restorePreview) {
      this.host.setPreviewAttr(false)
    }
  }

  private finishPlayback(runId: number, onStep?: TraceStepCallback): void {
    if (runId !== this.traceRunId)
      return

    this.resetTraceLayers(true)
    this.isPlaying = false
    this.activeAnimation = null
    this.host.setPlayingState(false)
    onStep?.(null, -1, true)
  }

  public play(onStep?: TraceStepCallback): void {
    this.stop()

    const svg = this.host.getSvg()
    const segments = this.host.getSegments()
    if (!svg || segments.length === 0) {
      onStep?.(null, -1, true)
      return
    }

    if (this.host.isPreviewMode()) {
      this.host.setSkeletonVisible(true)
    }

    if (prefersReducedMotion()) {
      const nextIndex = (this.traceIndex + 1) % segments.length
      this.traceIndex = nextIndex
      const seg = segments[nextIndex]
      this.host.applyHighlight(seg.id)
      onStep?.(seg.id, nextIndex, true)
      return
    }

    const items = buildTraceStrokes(svg, segments)
    if (items.length === 0) {
      onStep?.(null, -1, true)
      return
    }

    const totalLength = items.reduce((sum, item) => sum + item.length, 0)
    const totalDuration = Math.min(1650, Math.max(750, Math.round(totalLength * 22)))

    let covered = 0
    const segmentDurations = items.map((item) => {
      const u0 = covered / totalLength
      covered += item.length
      const u1 = covered / totalLength
      return Math.max(55, Math.round((easeTimeAtFraction(u1) - easeTimeAtFraction(u0)) * totalDuration))
    })

    const runId = ++this.traceRunId
    this.isPlaying = true
    this.host.clearHighlight()
    this.host.setPlayingState(true)

    const traceLayer = svg.querySelector<SVGGElement>(SKELETON_CONFIG.selectors.traceLayer)
    const strokeLayer = svg.querySelector<SVGGElement>(SKELETON_CONFIG.selectors.strokeLayer)
    strokeLayer?.classList.add(SKELETON_CONFIG.classes.dimmed)
    traceLayer?.classList.remove('opacity-0')
    traceLayer?.classList.add('opacity-100')

    const runNext = (index: number): void => {
      if (runId !== this.traceRunId)
        return

      if (index >= items.length) {
        traceLayer?.classList.remove('opacity-100')
        traceLayer?.classList.add('opacity-0')
        strokeLayer?.classList.remove(SKELETON_CONFIG.classes.dimmed)
        this.host.setPreviewAttr(true)

        this.cleanupTimeout = setTimeout(() => {
          this.cleanupTimeout = null
          if (runId === this.traceRunId) {
            traceLayer?.replaceChildren()
          }
        }, 220)

        this.traceTimeout = setTimeout(() => {
          this.traceTimeout = null
          this.finishPlayback(runId, onStep)
        }, 1000)
        return
      }

      const item = items[index]
      const segDuration = segmentDurations[index]
      const segEasing = getSegmentEasing(index, items.length)
      item.element.style.opacity = '1'
      onStep?.(item.segmentId, index, false)

      const completeSegment = (): void => {
        if (runId !== this.traceRunId)
          return
        item.element.style.strokeDasharray = ''
        item.element.style.strokeDashoffset = ''
        this.activeAnimation = null
        runNext(index + 1)
      }

      if (typeof item.element.animate === 'function') {
        item.element.style.strokeDashoffset = '0'
        const animation = item.element.animate(
          [
            { strokeDashoffset: item.dashLength },
            { strokeDashoffset: 0 },
          ],
          {
            duration: segDuration,
            easing: segEasing,
          },
        )
        this.activeAnimation = animation
        animation.finished?.catch(() => {})
        animation.addEventListener('finish', completeSegment, { once: true })
        return
      }

      this.traceTimeout = setTimeout(() => {
        this.traceTimeout = null
        completeSegment()
      }, segDuration)
    }

    runNext(0)
  }

  public stop(): void {
    const wasPlaying = this.isPlaying
    this.traceRunId++
    this.clearTimers()

    if (this.activeAnimation) {
      this.activeAnimation.cancel()
      this.activeAnimation = null
    }

    this.isPlaying = false
    this.resetTraceLayers(wasPlaying)
    this.host.setPlayingState(false)
  }
}
