import type { IconCategoryChangeDetail } from '@shared/events/iconCategoryChange'
import type { IconSettingsChangeDetail } from '@shared/events/iconSettingsChange'
import type { SegmentGeometry } from './skeletonGeometry'
import { applyIconCustomizeVars } from '@shared/dom/iconCustomizeVars'
import { getIconSvgByName, getIconSvgFromContainer } from '@shared/dom/iconRegistry'
import { ICON_CATEGORY_CHANGE } from '@shared/events/iconCategoryChange'
import { ICON_SETTINGS_CHANGE } from '@shared/events/iconSettingsChange'
import { cloneSvg } from '@shared/svg/svg'
import { extractSvgAnatomy } from './skeletonGeometry'
import { highlightSkeletonSegment, renderSkeletonSvg, SKELETON_CONFIG } from './skeletonRenderer'

interface SkeletonIconSource {
  name: string
  svg: SVGElement
}

function getCandidateIcons(): readonly SkeletonIconSource[] {
  const icons: SkeletonIconSource[] = []

  for (const name of SKELETON_CONFIG.random.candidates) {
    const svg = getIconSvgByName(name)
    if (svg)
      icons.push({ name, svg })
  }

  return icons
}

function getCatalogIcons(): readonly SkeletonIconSource[] {
  const seen = new Set<string>()
  const icons: SkeletonIconSource[] = []

  document.querySelectorAll<HTMLElement>('[data-icon-grid] [data-name]').forEach((container) => {
    const name = container.dataset.name
    if (!name || seen.has(name))
      return

    const svg = getIconSvgFromContainer(container)
    if (!svg)
      return

    seen.add(name)
    icons.push({ name, svg })
  })

  return icons
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export class SvgSkeleton extends HTMLElement {
  private sourceSvg: SVGElement | null = null
  private currentName: string | null = null
  private segments: SegmentGeometry[] = []
  private renderedSvg: SVGSVGElement | null = null
  private activeSegmentId: string | null = null
  private traceTimer: ReturnType<typeof setInterval> | null = null
  private traceIndex = -1

  connectedCallback(): void {
    this.addEventListener('click', this.handleClick)
    this.addEventListener('pointerdown', this.handlePointerDown)
    this.addEventListener('pointermove', this.handlePointerMove)
    this.addEventListener('pointerup', this.handlePointerEnd)
    this.addEventListener('pointercancel', this.handlePointerEnd)
    this.addEventListener('pointerleave', this.handlePointerLeave)
    document.addEventListener('keydown', this.handleKeyDown)

    if (this.hasAttribute('data-reactive')) {
      document.addEventListener(ICON_CATEGORY_CHANGE, this.handleIconCategoryChange)
    }

    document.addEventListener(ICON_SETTINGS_CHANGE, this.handleIconSettingsChange)

    if (this.querySelector(SKELETON_CONFIG.selectors.renderZone)) {
      this.initializeSource()
    }
    else {
      // Wait for child nodes when upgraded mid-parse (e.g. innerHTML insertion).
      queueMicrotask(() => {
        if (this.isConnected) {
          this.initializeSource()
        }
      })
    }
  }

  private initializeSource(): void {
    this.captureInitialSource()

    if (!this.sourceSvg && this.hasAttribute('data-random')) {
      this.pickRandomIcon()
      return
    }

    this.syncDetailLink()
    this.render()
  }

  disconnectedCallback(): void {
    this.stopStepTrace()
    this.removeEventListener('click', this.handleClick)
    this.removeEventListener('pointerdown', this.handlePointerDown)
    this.removeEventListener('pointermove', this.handlePointerMove)
    this.removeEventListener('pointerup', this.handlePointerEnd)
    this.removeEventListener('pointercancel', this.handlePointerEnd)
    this.removeEventListener('pointerleave', this.handlePointerLeave)
    document.removeEventListener('keydown', this.handleKeyDown)
    document.removeEventListener(ICON_CATEGORY_CHANGE, this.handleIconCategoryChange)
    document.removeEventListener(ICON_SETTINGS_CHANGE, this.handleIconSettingsChange)
  }

  private isInteractive(): boolean {
    return this.hasAttribute('data-interactive')
  }

  private isPreviewMode(): boolean {
    return this.hasAttribute('data-preview')
  }

  private setSkeletonVisible(visible: boolean): void {
    if (visible) {
      this.removeAttribute('data-preview')
    }
    else {
      this.stopStepTrace()
      this.clearHighlight()
      this.setAttribute('data-preview', '')
    }

    const toggleBtn = this.querySelector<HTMLButtonElement>('[data-skeleton-toggle]')
    if (toggleBtn) {
      toggleBtn.setAttribute('aria-pressed', String(visible))
    }
  }

  public toggleSkeletonMode(): void {
    this.setSkeletonVisible(this.isPreviewMode())
  }

  private setPlayingState(playing: boolean): void {
    const actions = this.querySelector<HTMLElement>('[data-skeleton-actions]')

    if (playing) {
      if (actions && document.activeElement && actions.contains(document.activeElement)) {
        this.focus({ preventScroll: true })
      }
      this.setAttribute('data-playing', '')
      actions?.setAttribute('inert', '')
      return
    }

    this.removeAttribute('data-playing')
    actions?.removeAttribute('inert')
  }

  private handleKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape')
      return

    if (this.isPlayingTrace()) {
      this.stopStepTrace()
      this.clearHighlight()
      return
    }

    if (this.activeSegmentId !== null) {
      this.clearHighlight()
    }
  }

  private handleClick = (event: MouseEvent): void => {
    const target = event.target as Element | null

    if (this.isPlayingTrace()) {
      this.stopStepTrace()
      this.clearHighlight()
      return
    }

    if (target?.closest('[data-skeleton-shuffle]')) {
      this.pickRandomIcon()
      return
    }

    if (target?.closest('[data-skeleton-toggle]')) {
      this.toggleSkeletonMode()
      return
    }

    if (target?.closest('[data-skeleton-play]')) {
      this.playStepTrace()
    }
  }

  private resolveTargetSegmentId(target: EventTarget | null): string | null {
    const el = target as Element | null
    if (!el || el.closest('[data-skeleton-actions]'))
      return null

    return el.closest<SVGElement>('[data-segment-id]')?.getAttribute('data-segment-id') ?? null
  }

  private handlePointerDown = (event: PointerEvent): void => {
    if (!this.isInteractive() || this.isPreviewMode() || this.isPlayingTrace())
      return

    if (event.pointerType !== 'touch')
      return

    const segmentId = this.resolveTargetSegmentId(event.target)
    if (segmentId !== this.activeSegmentId) {
      this.applyHighlight(segmentId)
    }
  }

  private handlePointerMove = (event: PointerEvent): void => {
    if (!this.isInteractive() || this.isPreviewMode() || this.isPlayingTrace())
      return

    const nextSegmentId = this.resolveTargetSegmentId(event.target)
    if (nextSegmentId !== this.activeSegmentId) {
      this.applyHighlight(nextSegmentId)
    }
  }

  private handlePointerEnd = (event: PointerEvent): void => {
    if (event.pointerType !== 'touch' || this.activeSegmentId === null || this.isPlayingTrace())
      return

    this.clearHighlight()
  }

  private handlePointerLeave = (): void => {
    if (!this.isInteractive() || this.activeSegmentId === null || this.isPlayingTrace())
      return

    this.clearHighlight()
  }

  private handleIconCategoryChange = (event: CustomEvent<IconCategoryChangeDetail>): void => {
    if (event.detail.svg) {
      this.setSourceSvg(event.detail.svg, event.detail.name ?? null)
    }
    else {
      this.hasAttribute('data-random')
        ? this.pickRandomIcon()
        : this.clearSourceSvg()
    }
  }

  private handleIconSettingsChange = (event: CustomEvent<IconSettingsChangeDetail>): void => {
    applyIconCustomizeVars(this, event.detail)
  }

  private captureInitialSource(): void {
    if (this.sourceSvg)
      return

    const sourceSlot = this.querySelector<HTMLElement>(SKELETON_CONFIG.selectors.sourceSlotSvg)
    const initialSvg = sourceSlot?.querySelector('svg')

    if (initialSvg) {
      this.sourceSvg = cloneSvg(initialSvg)
      this.currentName = this.dataset.name || this.closest<HTMLElement>('[data-name]')?.dataset.name || null
    }
  }

  public pickRandomIcon(): void {
    const icon = this.resolveRandomIcon()

    if (icon) {
      this.setSourceSvg(icon.svg, icon.name)
    }
  }

  private resolveRandomIcon(): SkeletonIconSource | null {
    const pool = SKELETON_CONFIG.random.useCandidates
      ? getCandidateIcons()
      : getCatalogIcons()

    if (pool.length === 0)
      return null

    const candidates = pool.length > 1 && this.currentName
      ? pool.filter(item => item.name !== this.currentName)
      : pool
    const selectionPool = candidates.length > 0
      ? candidates
      : pool

    return selectionPool[Math.floor(Math.random() * selectionPool.length)]
  }

  public setSourceIconByName(name: string): void {
    const svg = getIconSvgByName(name)

    if (svg) {
      this.setSourceSvg(svg, name)
    }
  }

  public setSourceSvg(svg: SVGElement, name: string | null = null): void {
    this.stopStepTrace()
    this.activeSegmentId = null
    this.traceIndex = -1
    this.sourceSvg = cloneSvg(svg)
    this.currentName = name
    this.syncDetailLink()
    this.render()
  }

  public clearSourceSvg(): void {
    this.stopStepTrace()
    this.activeSegmentId = null
    this.traceIndex = -1
    this.sourceSvg = null
    this.currentName = null
    this.syncDetailLink()
    this.render()
  }

  public getSegments(): readonly SegmentGeometry[] {
    return this.segments
  }

  public highlightSegment(segmentId: string | null): void {
    this.applyHighlight(segmentId)
  }

  public clearHighlight(): void {
    this.applyHighlight(null)
  }

  public isPlayingTrace(): boolean {
    return this.traceTimer !== null
  }

  public playStepTrace(onStep?: (segmentId: string | null, index: number, finished: boolean) => void): void {
    this.stopStepTrace()

    if (this.segments.length === 0) {
      onStep?.(null, -1, true)
      return
    }

    if (this.isPreviewMode()) {
      this.setSkeletonVisible(true)
    }

    if (prefersReducedMotion()) {
      const nextIndex = (this.traceIndex + 1) % this.segments.length
      this.traceIndex = nextIndex
      const seg = this.segments[nextIndex]
      this.applyHighlight(seg.id)
      onStep?.(seg.id, nextIndex, true)
      return
    }

    this.clearHighlight()
    this.setPlayingState(true)

    let step = 0
    const advance = (): void => {
      if (step >= this.segments.length) {
        this.stopStepTrace()
        this.clearHighlight()
        onStep?.(null, -1, true)
        return
      }
      const seg = this.segments[step]
      this.traceIndex = step
      this.applyHighlight(seg.id)
      onStep?.(seg.id, step, false)
      step++
    }

    advance()
    this.traceTimer = setInterval(advance, 550)
  }

  public stopStepTrace(): void {
    if (this.traceTimer !== null) {
      clearInterval(this.traceTimer)
      this.traceTimer = null
    }
    this.setPlayingState(false)
  }

  private applyHighlight(segmentId: string | null): void {
    this.activeSegmentId = segmentId
    if (!this.renderedSvg)
      return
    highlightSkeletonSegment(this.renderedSvg, segmentId, this.segments)
  }

  private syncDetailLink(): void {
    const link = this.querySelector<HTMLAnchorElement>('[data-skeleton-detail]')
    if (!link)
      return

    if (!this.currentName) {
      link.hidden = true
      link.setAttribute('href', '/')
      link.title = 'View icon details'
      link.setAttribute('aria-label', 'View icon details')
      return
    }

    link.setAttribute('href', `/icons/${this.currentName}`)
    link.title = `View ${this.currentName} details`
    link.setAttribute('aria-label', `View details for ${this.currentName}`)
    link.hidden = false
  }

  private render(): void {
    const zone = this.querySelector<HTMLDivElement>(SKELETON_CONFIG.selectors.renderZone)
    if (!zone)
      return

    zone.replaceChildren()
    this.renderedSvg = null
    this.segments = []
    this.activeSegmentId = null

    const sourceSlot = this.querySelector<HTMLElement>(SKELETON_CONFIG.selectors.sourceSlotSvg)
    if (!sourceSlot)
      return

    sourceSlot.replaceChildren()

    if (!this.sourceSvg)
      return

    sourceSlot.replaceChildren(cloneSvg(this.sourceSvg))

    const interactive = this.isInteractive()
    const hasPlay = Boolean(this.querySelector('[data-skeleton-play]'))
    if (interactive || hasPlay) {
      this.segments = extractSvgAnatomy(this.sourceSvg)
    }

    const svg = renderSkeletonSvg(cloneSvg(this.sourceSvg), {
      interactive,
      hasHighlightLayer: interactive || hasPlay,
      segments: this.segments,
    })
    this.renderedSvg = svg
    zone.appendChild(svg)

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        svg.classList.add(SKELETON_CONFIG.classes.parentVisible)
      })
    })
  }
}

if (!customElements.get('svg-skeleton')) {
  customElements.define('svg-skeleton', SvgSkeleton)
}
