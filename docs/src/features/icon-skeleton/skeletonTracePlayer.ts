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

export class SkeletonTracePlayer {
  private readonly host: TracePlayerHost
  private isPlaying = false
  private traceRunId = 0
  private activeAnimations: Animation[] = []
  private settleTimeout: ReturnType<typeof setTimeout> | null = null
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
    if (this.settleTimeout !== null) {
      clearTimeout(this.settleTimeout)
      this.settleTimeout = null
    }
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
    this.activeAnimations = []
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

    const {
      easeOut,
      traceEasing,
      penLiftGapMs,
      dotDurationMs,
      minStrokeDurationMs,
      minTraceBudgetMs,
      maxTraceBudgetMs,
      lengthDurationFactor,
      settleBeatMs,
      previewCleanupMs,
      previewHoldMs,
    } = SKELETON_CONFIG.motion

    const drawableLength = items.reduce((sum, item) => sum + (item.isDot ? 0 : item.length), 0)
    const drawBudget = Math.min(maxTraceBudgetMs, Math.max(minTraceBudgetMs, Math.round(drawableLength * lengthDurationFactor)))

    let elapsed = 0
    const timings = items.map((item, index) => {
      const duration = item.isDot
        ? dotDurationMs
        : Math.max(minStrokeDurationMs, Math.round((item.length / Math.max(drawableLength, 1)) * drawBudget))
      const delay = elapsed
      elapsed += duration + (
        index < items.length - 1
          ? penLiftGapMs
          : 0
      )
      return { duration, delay }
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

    onStep?.(items[0].segmentId, 0, false)

    const handleTraceComplete = (): void => {
      if (runId !== this.traceRunId)
        return

      this.settleTimeout = setTimeout(() => {
        this.settleTimeout = null
        if (runId !== this.traceRunId)
          return

        this.host.setPreviewAttr(true)

        this.cleanupTimeout = setTimeout(() => {
          this.cleanupTimeout = null
          if (runId !== this.traceRunId)
            return
          traceLayer?.classList.remove('opacity-100')
          traceLayer?.classList.add('opacity-0')
          traceLayer?.replaceChildren()
          strokeLayer?.classList.remove(SKELETON_CONFIG.classes.dimmed)
        }, previewCleanupMs)

        this.traceTimeout = setTimeout(() => {
          this.traceTimeout = null
          this.finishPlayback(runId, onStep)
        }, previewHoldMs)
      }, settleBeatMs)
    }

    if (typeof items[0].element.animate === 'function') {
      this.activeAnimations = items.map((item, index) => {
        const { duration, delay } = timings[index]
        const keyframes: Keyframe[] = item.isDot
          ? [
              { opacity: 0 },
              { opacity: 1 },
            ]
          : [
              { strokeDashoffset: item.dashLength, opacity: 1 },
              { strokeDashoffset: 0, opacity: 1 },
            ]
        const animation = item.element.animate(keyframes, {
          duration,
          delay,
          easing: item.isDot ? easeOut : traceEasing,
          fill: 'forwards',
        })
        animation.addEventListener('finish', () => {
          if (runId !== this.traceRunId)
            return
          item.element.style.opacity = '1'
          item.element.style.strokeDasharray = ''
          item.element.style.strokeDashoffset = ''
        }, { once: true })
        animation.finished?.catch(() => {})
        return animation
      })

      const lastAnimation = this.activeAnimations[this.activeAnimations.length - 1]
      lastAnimation?.addEventListener('finish', handleTraceComplete, { once: true })
      return
    }

    this.traceTimeout = setTimeout(() => {
      this.traceTimeout = null
      if (runId !== this.traceRunId)
        return

      for (const item of items) {
        item.element.style.opacity = '1'
        if (!item.isDot) {
          item.element.style.strokeDasharray = ''
          item.element.style.strokeDashoffset = ''
        }
      }
      handleTraceComplete()
    }, elapsed)
  }

  public stop(): void {
    const wasPlaying = this.isPlaying
    this.traceRunId++
    this.clearTimers()

    for (const animation of this.activeAnimations) {
      animation.cancel()
    }
    this.activeAnimations = []

    this.isPlaying = false
    this.resetTraceLayers(wasPlaying)
    this.host.setPlayingState(false)
  }
}
