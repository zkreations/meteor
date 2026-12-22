import type { IconCategoryChangeDetail } from '@shared/events/iconCategoryChange'
import type { IconSettingsChangeDetail } from '@shared/events/iconSettingsChange'
import type { SegmentGeometry } from './skeletonGeometry'
import type { TraceStepCallback } from './skeletonTracePlayer'
import { applyIconCustomizeVars } from '@shared/dom/iconCustomizeVars'
import { getCatalogIcons } from '@shared/dom/iconRegistry'
import { ICON_CATEGORY_CHANGE } from '@shared/events/iconCategoryChange'
import { ICON_SETTINGS_CHANGE } from '@shared/events/iconSettingsChange'
import { cloneSvg } from '@shared/svg/svg'
import { extractSvgAnatomy, formatSegmentLabel } from './skeletonGeometry'
import { highlightSkeletonSegment, renderSkeletonSvg } from './skeletonRenderer'
import { SkeletonTracePlayer } from './skeletonTracePlayer'

const HOST_SELECTORS = {
  renderZone: '.render-zone',
  sourceSlotSvg: '.source-slot',
} as const

interface SkeletonIconSource {
  name: string
  svg: SVGElement
}

export class SvgSkeleton extends HTMLElement {
  private sourceSvg: SVGElement | null = null
  private currentName: string | null = null
  private segments: SegmentGeometry[] = []
  private renderedSvg: SVGSVGElement | null = null
  private activeSegmentId: string | null = null
  private readonly tracePlayer = new SkeletonTracePlayer({
    getSvg: () => this.renderedSvg,
    getSegments: () => this.segments,
    isPreviewMode: () => this.isPreviewMode(),
    setSkeletonVisible: visible => this.setSkeletonVisible(visible),
    setPreviewAttr: (active) => {
      if (active)
        this.setAttribute('data-preview', '')
      else
        this.removeAttribute('data-preview')
    },
    setPlayingState: playing => this.setPlayingState(playing),
    clearHighlight: () => this.clearHighlight(),
    applyHighlight: segmentId => this.applyHighlight(segmentId),
  })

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

    if (this.querySelector(HOST_SELECTORS.renderZone)) {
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
        if (!this.hasAttribute('tabindex'))
          this.tabIndex = -1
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
    if (event.key !== 'Escape' || event.defaultPrevented)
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

    const sourceSlot = this.querySelector<HTMLElement>(HOST_SELECTORS.sourceSlotSvg)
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
    const pool = getCatalogIcons()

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

  public setSourceSvg(svg: SVGElement, name: string | null = null): void {
    this.stopStepTrace()
    this.activeSegmentId = null
    this.tracePlayer.resetIndex()
    this.sourceSvg = cloneSvg(svg)
    this.currentName = name
    this.syncDetailLink()
    this.render()
  }

  public clearSourceSvg(): void {
    this.stopStepTrace()
    this.activeSegmentId = null
    this.tracePlayer.resetIndex()
    this.sourceSvg = null
    this.currentName = null
    this.syncDetailLink()
    this.render()
  }

  public clearHighlight(): void {
    this.applyHighlight(null)
  }

  public isPlayingTrace(): boolean {
    return this.tracePlayer.isPlayingTrace()
  }

  public playStepTrace(onStep?: TraceStepCallback): void {
    this.tracePlayer.play(onStep)
  }

  public stopStepTrace(): void {
    this.tracePlayer.stop()
  }

  private applyHighlight(segmentId: string | null): void {
    this.activeSegmentId = segmentId
    this.syncSegmentLabel(segmentId)
    if (!this.renderedSvg)
      return
    highlightSkeletonSegment(this.renderedSvg, segmentId)
  }

  private syncSegmentLabel(segmentId: string | null, resetText = false): void {
    const label = this.querySelector<HTMLElement>('[data-skeleton-label]')
    if (!label)
      return

    const segment = segmentId
      ? this.segments.find(item => item.id === segmentId)
      : undefined

    if (!segment) {
      label.removeAttribute('data-visible')
      if (resetText)
        label.textContent = ''
      return
    }

    label.textContent = formatSegmentLabel(segment)
    label.setAttribute('data-visible', '')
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
    const zone = this.querySelector<HTMLDivElement>(HOST_SELECTORS.renderZone)
    if (!zone)
      return

    zone.replaceChildren()
    this.renderedSvg = null
    this.segments = []
    this.activeSegmentId = null
    this.syncSegmentLabel(null, true)

    const sourceSlot = this.querySelector<HTMLElement>(HOST_SELECTORS.sourceSlotSvg)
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
  }
}

if (!customElements.get('svg-skeleton')) {
  customElements.define('svg-skeleton', SvgSkeleton)
}
