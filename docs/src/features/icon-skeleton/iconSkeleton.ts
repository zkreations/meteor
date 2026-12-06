import type { IconCategoryChangeDetail } from '@shared/events/iconCategoryChange'
import type { IconSettingsChangeDetail } from '@shared/events/iconSettingsChange'
import { applyIconCustomizeVars } from '@shared/dom/iconCustomizeVars'
import { getIconSvgByName, getIconSvgFromContainer } from '@shared/dom/iconRegistry'
import { ICON_CATEGORY_CHANGE } from '@shared/events/iconCategoryChange'
import { ICON_SETTINGS_CHANGE } from '@shared/events/iconSettingsChange'
import { cloneSvg } from '@shared/svg/svg'
import { renderSkeletonSvg, SKELETON_CONFIG } from './skeletonRenderer'

let cachedCatalogSvgs: readonly SVGElement[] | null = null

function getCatalogIconSvgs(): readonly SVGElement[] {
  if (cachedCatalogSvgs)
    return cachedCatalogSvgs

  const seen = new Set<string>()
  const svgs: SVGElement[] = []

  document.querySelectorAll<HTMLElement>('[data-icon-grid] [data-name]').forEach((container) => {
    const name = container.dataset.name
    if (!name || seen.has(name))
      return

    const svg = getIconSvgFromContainer(container)
    if (!svg)
      return

    seen.add(name)
    svgs.push(svg)
  })

  if (svgs.length > 0) {
    cachedCatalogSvgs = svgs
  }

  return svgs
}

export class SvgSkeleton extends HTMLElement {
  private sourceSvg: SVGElement | null = null

  connectedCallback(): void {
    this.captureInitialSource()

    if (this.hasAttribute('data-reactive')) {
      document.addEventListener(ICON_CATEGORY_CHANGE, this.handleIconCategoryChange)
    }

    document.addEventListener(ICON_SETTINGS_CHANGE, this.handleIconSettingsChange)

    if (!this.sourceSvg && this.hasAttribute('data-random')) {
      this.pickRandomIcon()
      return
    }

    this.render()
  }

  disconnectedCallback(): void {
    document.removeEventListener(ICON_CATEGORY_CHANGE, this.handleIconCategoryChange)
    document.removeEventListener(ICON_SETTINGS_CHANGE, this.handleIconSettingsChange)
  }

  private handleIconCategoryChange = (event: CustomEvent<IconCategoryChangeDetail>): void => {
    if (event.detail.svg) {
      this.setSourceSvg(event.detail.svg)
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
    }
  }

  public pickRandomIcon(): void {
    const svg = this.resolveRandomIconSvg()

    if (svg) {
      this.setSourceSvg(svg)
    }
  }

  private resolveRandomIconSvg(): SVGElement | null {
    if (!SKELETON_CONFIG.random.useCandidates) {
      const catalogSvgs = getCatalogIconSvgs()
      if (catalogSvgs.length > 0) {
        return catalogSvgs[Math.floor(Math.random() * catalogSvgs.length)]
      }
    }

    const candidates: readonly string[] = SKELETON_CONFIG.random.candidates
    if (candidates.length === 0)
      return null

    const name = candidates[Math.floor(Math.random() * candidates.length)]
    return getIconSvgByName(name)
  }

  public setSourceIconByName(name: string): void {
    const svg = getIconSvgByName(name)

    if (svg) {
      this.setSourceSvg(svg)
    }
  }

  public setSourceSvg(svg: SVGElement): void {
    this.sourceSvg = cloneSvg(svg)
    this.render()
  }

  public clearSourceSvg(): void {
    this.sourceSvg = null
    this.render()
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

    if (this.sourceSvg) {
      sourceSlot.replaceChildren(cloneSvg(this.sourceSvg))
    }

    const rawSvg = sourceSlot.innerHTML.trim()
    if (!rawSvg)
      return

    const parsed = new DOMParser().parseFromString(rawSvg, 'image/svg+xml')
    const sourceSvg = parsed.querySelector('svg')
    if (!sourceSvg)
      return

    const svg = renderSkeletonSvg(sourceSvg)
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
