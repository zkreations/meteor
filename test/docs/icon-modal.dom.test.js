import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { initTabsFramework, snippet } from '../../docs/src/features/framework-tabs/FrameworkTabs.ts'
import { bindIconActionButtons } from '../../docs/src/features/icon-export/iconActions.ts'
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
    localStorage.clear()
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

  it('switches primary tabs with arrow keys, pre-displays Astro on More trigger, and persists choice', () => {
    document.body.innerHTML = `
      <div data-framework-tabs-container>
        <div role="tablist" aria-label="Frameworks">
          <button type="button" role="tab" data-impl-toggle="react" aria-selected="true" tabindex="0">React</button>
          <button type="button" role="tab" data-impl-toggle="vue" aria-selected="false" tabindex="-1">Vue</button>
          <button type="button" role="tab" data-impl-toggle="svelte" aria-selected="false" tabindex="-1">Svelte</button>
        </div>
        <button type="button" data-dropdown-trigger="frameworks-modal" data-more-active="false">
          <span data-impl-more-label data-default-label="Astro">Astro</span>
          <span data-impl-more-chevron></span>
        </button>
        <div data-dropdown="frameworks-modal" role="menu">
          <button type="button" role="menuitemradio" data-impl-toggle="astro" data-impl-secondary="true" data-impl-label="Astro" data-dropdown-close aria-checked="false">
            Astro
            <span data-impl-check class="invisible"></span>
          </button>
          <button type="button" role="menuitemradio" data-impl-toggle="solid" data-impl-secondary="true" data-impl-label="Solid" data-dropdown-close aria-checked="false">
            Solid
            <span data-impl-check class="invisible"></span>
          </button>
        </div>
        <pre data-impl-display></pre>
      </div>
    `

    const container = document.querySelector('[data-framework-tabs-container]')
    const cleanupDropdowns = initDropdowns(container)
    const controller = initTabsFramework(container, 'star')
    const tablist = container.querySelector('[role="tablist"]')
    const reactTab = container.querySelector('[data-impl-toggle="react"]')
    const vueTab = container.querySelector('[data-impl-toggle="vue"]')
    const astroItem = container.querySelector('[data-impl-toggle="astro"]')
    const solidItem = container.querySelector('[data-impl-toggle="solid"]')
    const moreTrigger = container.querySelector('[data-dropdown-trigger="frameworks-modal"]')
    const moreLabel = container.querySelector('[data-impl-more-label]')
    const display = container.querySelector('[data-impl-display]')

    expect(display.textContent).toBe(snippet('star', 'react'))
    expect(moreTrigger.dataset.moreActive).toBe('false')
    expect(moreLabel.textContent).toBe('Astro')

    reactTab.focus()
    tablist.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    expect(document.activeElement).toBe(vueTab)
    expect(vueTab.getAttribute('aria-selected')).toBe('true')
    expect(reactTab.getAttribute('aria-selected')).toBe('false')
    expect(display.textContent).toBe(snippet('star', 'vue'))

    solidItem.click()
    expect(controller.getCurrentFramework()).toBe('solid')
    expect(display.textContent).toBe(snippet('star', 'solid'))
    expect(vueTab.getAttribute('aria-selected')).toBe('false')
    expect(reactTab.tabIndex).toBe(0)
    expect(moreTrigger.dataset.moreActive).toBe('true')
    expect(moreLabel.textContent).toBe('Solid')
    expect(solidItem.getAttribute('aria-checked')).toBe('true')
    expect(astroItem.getAttribute('aria-checked')).toBe('false')
    expect(localStorage.getItem('meteor-framework')).toBe('solid')

    const restored = initTabsFramework(container, 'star')
    expect(restored.getCurrentFramework()).toBe('solid')

    reactTab.click()
    expect(moreTrigger.dataset.moreActive).toBe('false')
    expect(moreLabel.textContent).toBe('Astro')
    cleanupDropdowns()
  })

  it('closes nested dropdown on Escape without closing the open icon modal', () => {
    document.body.innerHTML = `
      <div data-icon-grid>
        <article data-name="star" class="icon-card">
          <button type="button" data-open-icon-modal>
            <span class="icon-preview">
              <svg viewBox="0 0 24 24"><path d="M12 2l3 7h7" /></svg>
            </span>
          </button>
        </article>
        <div data-icon-modal class="modal" role="dialog" aria-modal="true" aria-hidden="true">
          <button type="button" data-modal-backdrop></button>
          <div class="modal-dialog">
            <div data-modal-icon-preview></div>
            <button type="button" data-copy-name></button>
            <button type="button" data-dropdown-trigger="copy-formats-modal">More</button>
            <div data-dropdown="copy-formats-modal" role="menu">
              <button type="button" data-action-copy-css data-dropdown-close>CSS</button>
              <button type="button" data-action-copy-base64 data-dropdown-close>Base64</button>
            </div>
          </div>
          <div data-modal-source-svg hidden></div>
        </div>
      </div>
    `

    const root = document.querySelector('[data-icon-grid]')
    const modal = root.querySelector('[data-icon-modal]')
    initIconModal(root)
    const cleanupDropdowns = initDropdowns(root)

    root.querySelector('[data-open-icon-modal]').click()
    expect(modal.classList.contains('modal-open')).toBe(true)

    const trigger = root.querySelector('[data-dropdown-trigger="copy-formats-modal"]')
    const panel = root.querySelector('[data-dropdown="copy-formats-modal"]')
    const cssItem = root.querySelector('[data-action-copy-css]')
    const base64Item = root.querySelector('[data-action-copy-base64]')

    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    expect(panel.classList.contains('dropdown-visible')).toBe(true)
    expect(document.activeElement).toBe(cssItem)

    panel.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    expect(document.activeElement).toBe(base64Item)

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(panel.classList.contains('dropdown-visible')).toBe(false)
    expect(document.activeElement).toBe(trigger)
    expect(modal.classList.contains('modal-open')).toBe(true)

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(modal.classList.contains('modal-open')).toBe(false)
    cleanupDropdowns()
  })

  it('copies Data URI, Base64, and CSS mask snippets from IconActions', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })

    document.body.innerHTML = `
      <div data-actions-root>
        <button type="button" data-action-copy-data-uri>Data URI</button>
        <button type="button" data-action-copy-base64>Base64</button>
        <button type="button" data-action-copy-css>CSS</button>
      </div>
    `

    const root = document.querySelector('[data-actions-root]')
    const svg = new DOMParser()
      .parseFromString('<svg viewBox="0 0 24 24"><path d="M5 12h14" /></svg>', 'image/svg+xml')
      .querySelector('svg')

    bindIconActionButtons(root, () => ({ svg, name: 'minus' }))

    root.querySelector('[data-action-copy-data-uri]').click()
    await Promise.resolve()
    expect(writeText).toHaveBeenLastCalledWith(expect.stringMatching(/^data:image\/svg\+xml,%3Csvg/))

    root.querySelector('[data-action-copy-base64]').click()
    await Promise.resolve()
    const base64Call = writeText.mock.calls.at(-1)[0]
    expect(base64Call).toMatch(/^data:image\/svg\+xml;base64,/)
    expect(atob(base64Call.replace('data:image/svg+xml;base64,', ''))).toContain('class="i i-minus"')

    root.querySelector('[data-action-copy-css]').click()
    await Promise.resolve()
    const cssCall = writeText.mock.calls.at(-1)[0]
    expect(cssCall).toContain('.i-minus {')
    expect(cssCall).toContain('mask: url("data:image/svg+xml,')
    expect(cssCall).toContain('background-color: currentColor;')
  })
})
