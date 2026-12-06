import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { initIconModal } from '../../docs/src/features/icon-modal/iconModal.ts'
import { renderSkeletonSvg } from '../../docs/src/features/icon-skeleton/skeletonRenderer.ts'
import { initDropdowns } from '../../docs/src/shared/ui/dropdown.ts'

function createCatalogDom() {
  document.body.innerHTML = `
    <div data-icon-grid>
      <div class="relative">
        <button type="button" data-dropdown-trigger="categories">Categories</button>
        <div data-dropdown="categories" role="menu">
          <button type="button" data-category="all" data-dropdown-close>All</button>
        </div>
      </div>

      <article data-name="star" class="icon-card">
        <button type="button" data-open-icon-modal>
          <span class="icon-preview">
            <svg viewBox="0 0 24 24"><path d="M12 2l3 7h7l-5.5 4 2 7L12 16l-6.5 4 2-7L2 9h7z" /></svg>
          </span>
        </button>
      </article>

      <article data-name="broken-card" class="icon-card">
        <button type="button" data-open-icon-modal>
          <span class="icon-preview"></span>
        </button>
      </article>

      <div data-icon-modal class="modal" role="dialog" aria-modal="true" aria-hidden="true">
        <button type="button" data-modal-backdrop></button>
        <div class="modal-dialog">
          <div data-modal-icon-preview></div>
          <button type="button" data-copy-name></button>
          <button type="button" data-copy-component-name></button>
          <button type="button" data-copy-html></button>
          <a href="/" data-modal-view-full-info></a>
          <div data-modal-tabs-wrapper>
            <button type="button" data-impl-toggle="astro" aria-selected="true">Astro</button>
            <pre data-impl-display></pre>
          </div>
        </div>
        <div data-modal-source-svg hidden></div>
      </div>
    </div>
  `
  return document.querySelector('[data-icon-grid]')
}

describe('docs iconModal, dropdown focus, scrollLock, and skeletonRenderer', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
    document.body.style.overflow = ''
    document.body.style.paddingRight = ''
    document.documentElement.classList.remove('has-modal-open')
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('keeps scroll locked and modal open when Escape was pressed before opening', async () => {
    const root = createCatalogDom()
    const modal = root.querySelector('[data-icon-modal]')
    modal.style.transitionDuration = '0.3s'

    initIconModal(root)

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))

    root.querySelector('[data-name="star"] [data-open-icon-modal]').click()

    expect(modal.classList.contains('modal-open')).toBe(true)
    expect(modal.getAttribute('aria-hidden')).toBe('false')
    expect(document.documentElement.classList.contains('has-modal-open')).toBe(true)
    expect(document.body.style.overflow).toBe('hidden')

    const transitionEnd = new Event('transitionend')
    modal.dispatchEvent(transitionEnd)
    await Promise.resolve()

    expect(modal.classList.contains('modal-open')).toBe(true)
    expect(document.documentElement.classList.contains('has-modal-open')).toBe(true)
    expect(document.body.style.overflow).toBe('hidden')
  })

  it('restores focus to dropdown trigger on Escape when iconModal is closed', () => {
    const root = createCatalogDom()
    initIconModal(root)
    const cleanupDropdowns = initDropdowns(root)

    const trigger = root.querySelector('[data-dropdown-trigger="categories"]')
    const panel = root.querySelector('[data-dropdown="categories"]')
    const item = root.querySelector('[data-category="all"]')

    expect(trigger.getAttribute('aria-controls')).toBe('dropdown-categories')
    expect(panel.getAttribute('aria-hidden')).toBe('true')
    expect(panel.inert).toBe(true)

    trigger.click()
    expect(panel.getAttribute('aria-hidden')).toBe(null)
    expect(panel.inert).toBe(false)

    item.focus()
    expect(document.activeElement).toBe(item)

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))

    expect(document.activeElement).toBe(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(panel.getAttribute('aria-hidden')).toBe('true')
    expect(panel.inert).toBe(true)
    cleanupDropdowns()
  })

  it('closes active dropdown when another opens or focus leaves outside', () => {
    document.body.innerHTML = `
      <div data-root>
        <button type="button" data-dropdown-trigger="categories">Categories</button>
        <div data-dropdown="categories" role="menu">
          <button type="button" data-category="all">All</button>
        </div>
        <button type="button" data-dropdown-trigger="settings">Settings</button>
        <div data-dropdown="settings" role="dialog">
          <button type="button" data-reset-settings>Reset</button>
        </div>
        <input type="text" data-outside />
      </div>
    `

    const root = document.querySelector('[data-root]')
    const cleanupDropdowns = initDropdowns(root)
    const catTrigger = root.querySelector('[data-dropdown-trigger="categories"]')
    const catPanel = root.querySelector('[data-dropdown="categories"]')
    const setTrigger = root.querySelector('[data-dropdown-trigger="settings"]')
    const setPanel = root.querySelector('[data-dropdown="settings"]')
    const outsideInput = root.querySelector('[data-outside]')

    catTrigger.click()
    expect(catPanel.classList.contains('dropdown-visible')).toBe(true)

    setTrigger.click()
    expect(catPanel.classList.contains('dropdown-visible')).toBe(false)
    expect(setPanel.classList.contains('dropdown-visible')).toBe(true)

    outsideInput.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    expect(setPanel.classList.contains('dropdown-visible')).toBe(false)
    expect(setPanel.getAttribute('aria-hidden')).toBe('true')
    expect(setPanel.inert).toBe(true)

    cleanupDropdowns()
  })

  it('does not wedge modal state when clicking a card missing an SVG', () => {
    const root = createCatalogDom()
    const modal = root.querySelector('[data-icon-modal]')
    initIconModal(root)

    root.querySelector('[data-name="broken-card"] [data-open-icon-modal]').click()
    expect(modal.classList.contains('modal-open')).toBe(false)

    root.querySelector('[data-name="star"] [data-open-icon-modal]').click()
    expect(modal.classList.contains('modal-open')).toBe(true)
    expect(root.querySelector('[data-copy-name]').textContent).toBe('star')
  })

  it('ignores child transitionend and restores scroll on modal transitionend or fallback timeout', async () => {
    vi.useFakeTimers()
    const root = createCatalogDom()
    const modal = root.querySelector('[data-icon-modal]')
    const dialog = root.querySelector('.modal-dialog')
    modal.style.transitionDuration = '200ms'

    initIconModal(root)

    root.querySelector('[data-name="star"] [data-open-icon-modal]').click()
    expect(document.body.style.overflow).toBe('hidden')

    root.querySelector('[data-modal-backdrop]').click()
    expect(modal.classList.contains('modal-open')).toBe(false)

    // Bubbled transitionend from child dialog must not unlock prematurely
    dialog.dispatchEvent(new Event('transitionend', { bubbles: true }))
    await Promise.resolve()
    expect(document.body.style.overflow).toBe('hidden')
    expect(document.documentElement.classList.contains('has-modal-open')).toBe(true)

    // Fallback timeout unlocks even if modal transitionend never fires
    await vi.advanceTimersByTimeAsync(260)
    expect(document.body.style.overflow).toBe('')
    expect(document.documentElement.classList.contains('has-modal-open')).toBe(false)
  })

  it('renders skeleton SVG directly from an SVGElement without xmlns on child elements', () => {
    const parser = new DOMParser()
    const sourceSvg = parser
      .parseFromString('<svg viewBox="0 0 24 24"><path d="M2 2C4 2 6 4 8 6" /></svg>', 'image/svg+xml')
      .querySelector('svg')

    const rendered = renderSkeletonSvg(sourceSvg)
    expect(rendered.tagName.toLowerCase()).toBe('svg')
    expect(rendered.querySelectorAll('circle').length).toBe(4)

    for (const child of rendered.querySelectorAll('*')) {
      expect(child.hasAttribute('xmlns')).toBe(false)
    }
  })
})
