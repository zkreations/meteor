import type { IconCategoryChangeDetail } from '@shared/events/iconCategoryChange'
import type { IconSettingsChangeDetail } from '@shared/events/iconSettingsChange'
import { applyIconCustomizeVars } from '@shared/dom/iconCustomizeVars'
import { getIconSvgByName, getIconSvgFromContainer } from '@shared/dom/iconRegistry'
import { ICON_CATEGORY_CHANGE } from '@shared/events/iconCategoryChange'
import { ICON_SETTINGS_CHANGE } from '@shared/events/iconSettingsChange'
import { cloneSvg } from '@shared/svg/svg'
import { renderSkeletonSvg, SKELETON_CONFIG } from './skeletonRenderer'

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

export class SvgSkeleton extends HTMLElement {
  private sourceSvg: SVGElement | null = null
  private currentName: string | null = null

  connectedCallback(): void {
    this.addEventListener('click', this.handleClick)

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
    this.removeEventListener('click', this.handleClick)
    document.removeEventListener(ICON_CATEGORY_CHANGE, this.handleIconCategoryChange)
    document.removeEventListener(ICON_SETTINGS_CHANGE, this.handleIconSettingsChange)
  }

  private handleClick = (event: MouseEvent): void => {
    const target = event.target as Element | null
    if (target?.closest('[data-skeleton-shuffle]')) {
      this.pickRandomIcon()
    }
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
    this.sourceSvg = cloneSvg(svg)
    this.currentName = name
    this.syncDetailLink()
    this.render()
  }

  public clearSourceSvg(): void {
    this.sourceSvg = null
    this.currentName = null
    this.syncDetailLink()
    this.render()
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

    const sourceSlot = this.querySelector<HTMLElement>(SKELETON_CONFIG.selectors.sourceSlotSvg)
    if (!sourceSlot)
      return

    sourceSlot.replaceChildren()

    if (!this.sourceSvg)
      return

    sourceSlot.replaceChildren(cloneSvg(this.sourceSvg))

    const svg = renderSkeletonSvg(cloneSvg(this.sourceSvg))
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
