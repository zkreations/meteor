import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computeVisibleTabCount, initTabsFramework, snippet } from '../../docs/src/features/framework-tabs/FrameworkTabs.ts'
import { bindIconActionButtons } from '../../docs/src/features/icon-export/iconActions.ts'
import { initIconModal } from '../../docs/src/features/icon-modal/iconModal.ts'
import { renderSkeletonSvg } from '../../docs/src/features/icon-skeleton/skeletonRenderer.ts'
import { computeDropdownPlacement, initDropdowns } from '../../docs/src/shared/ui/dropdown.ts'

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
          <span class="icon-preview" data-icon-svg-host>
            <svg viewBox="0 0 24 24"><path d="M12 2l3 7h7l-5.5 4 2 7L12 16l-6.5 4 2-7L2 9h7z" /></svg>
          </span>
        </button>
      </article>

      <article data-name="broken-card" class="icon-card">
        <button type="button" data-open-icon-modal>
          <span class="icon-preview" data-icon-svg-host></span>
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
  const cleanups = []

  beforeEach(() => {
    document.body.innerHTML = ''
    document.body.style.overflow = ''
    document.body.style.paddingRight = ''
    document.documentElement.classList.remove('has-modal-open')
    localStorage.clear()
  })

  afterEach(() => {
    while (cleanups.length > 0) {
      cleanups.pop()()
    }
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('keeps scroll locked and modal open when Escape was pressed before opening', async () => {
    const root = createCatalogDom()
    const modal = root.querySelector('[data-icon-modal]')
    modal.style.transitionDuration = '0.3s'

    cleanups.push(initIconModal(root))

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
    cleanups.push(initIconModal(root))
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
    cleanups.push(initIconModal(root))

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

    cleanups.push(initIconModal(root))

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

  it('switches visible tabs with arrow keys, pre-displays first overflow option, and persists choice', () => {
    document.body.innerHTML = `
      <div data-framework-tabs-container data-max-visible="2">
        <div data-impl-header>
          <div role="tablist" aria-label="Frameworks">
            <button type="button" role="tab" data-impl-toggle="react" aria-selected="true" tabindex="0">React</button>
            <button type="button" role="tab" data-impl-toggle="vue" aria-selected="false" tabindex="-1">Vue</button>
            <button type="button" role="tab" data-impl-toggle="astro" hidden aria-selected="false" tabindex="-1">Astro</button>
            <button type="button" role="tab" data-impl-toggle="solid" hidden aria-selected="false" tabindex="-1">Solid</button>
          </div>
          <div class="relative">
            <button type="button" data-dropdown-trigger="frameworks-modal" data-more-active="false">
              <span data-impl-more-label data-default-label="Astro">Astro</span>
              <span data-impl-more-chevron></span>
            </button>
            <div data-dropdown="frameworks-modal" role="menu">
              <button type="button" role="menuitemradio" data-impl-toggle="react" data-impl-overflow="true" data-impl-label="React" data-dropdown-close hidden aria-checked="false">React</button>
              <button type="button" role="menuitemradio" data-impl-toggle="vue" data-impl-overflow="true" data-impl-label="Vue" data-dropdown-close hidden aria-checked="false">Vue</button>
              <button type="button" role="menuitemradio" data-impl-toggle="astro" data-impl-overflow="true" data-impl-label="Astro" data-dropdown-close aria-checked="false">
                Astro
                <span data-impl-check class="invisible"></span>
              </button>
              <button type="button" role="menuitemradio" data-impl-toggle="solid" data-impl-overflow="true" data-impl-label="Solid" data-dropdown-close aria-checked="false">
                Solid
                <span data-impl-check class="invisible"></span>
              </button>
            </div>
          </div>
        </div>
        <pre data-impl-display></pre>
      </div>
    `

    const container = document.querySelector('[data-framework-tabs-container]')
    const cleanupDropdowns = initDropdowns(container)
    const controller = initTabsFramework(container, 'star')
    cleanups.push(() => controller.destroy())
    const tablist = container.querySelector('[role="tablist"]')
    const reactTab = container.querySelector('[role="tab"][data-impl-toggle="react"]')
    const vueTab = container.querySelector('[role="tab"][data-impl-toggle="vue"]')
    const astroItem = container.querySelector('[data-impl-overflow="true"][data-impl-toggle="astro"]')
    const solidItem = container.querySelector('[data-impl-overflow="true"][data-impl-toggle="solid"]')
    const moreTrigger = container.querySelector('[data-dropdown-trigger="frameworks-modal"]')
    const moreLabel = container.querySelector('[data-impl-more-label]')
    const display = container.querySelector('[data-impl-display]')

    expect(display.textContent).toBe(snippet('star', 'react'))
    expect(moreTrigger.dataset.moreActive).toBe('false')
    expect(moreLabel.textContent).toBe('Astro')

    // ArrowRight wraps only across visible tabs, skipping hidden overflow tabs
    reactTab.focus()
    tablist.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    expect(document.activeElement).toBe(vueTab)
    expect(vueTab.getAttribute('aria-selected')).toBe('true')
    expect(reactTab.getAttribute('aria-selected')).toBe('false')
    expect(display.textContent).toBe(snippet('star', 'vue'))

    tablist.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    expect(document.activeElement).toBe(reactTab)

    solidItem.click()
    expect(controller.getCurrentFramework()).toBe('solid')
    expect(display.textContent).toBe(snippet('star', 'solid'))
    expect(reactTab.getAttribute('aria-selected')).toBe('false')
    expect(reactTab.tabIndex).toBe(0)
    expect(moreTrigger.dataset.moreActive).toBe('true')
    expect(moreLabel.textContent).toBe('Solid')
    expect(solidItem.getAttribute('aria-checked')).toBe('true')
    expect(astroItem.getAttribute('aria-checked')).toBe('false')
    expect(localStorage.getItem('meteor-framework')).toBe('solid')

    const restored = initTabsFramework(container, 'star')
    cleanups.push(() => restored.destroy())
    expect(restored.getCurrentFramework()).toBe('solid')

    reactTab.click()
    expect(moreTrigger.dataset.moreActive).toBe('false')
    expect(moreLabel.textContent).toBe('Astro')
    cleanupDropdowns()
  })

  it('computes responsive visible tab count without overflow or scrollbars', () => {
    const tabWidths = [50, 40, 55, 70, 50, 60]

    // Wide container without maxVisible fits all tabs without More dropdown
    expect(computeVisibleTabCount({
      headerWidth: 450,
      copyWidth: 24,
      moreWidth: 72,
      headerGap: 12,
      tabGap: 12,
      tabWidths,
    })).toBe(6)

    // Wide container with maxVisible=4 caps visible tabs at 4
    expect(computeVisibleTabCount({
      headerWidth: 450,
      copyWidth: 24,
      moreWidth: 72,
      headerGap: 12,
      tabGap: 12,
      tabWidths,
      maxVisible: 4,
    })).toBe(4)

    // Narrow mobile container automatically moves Angular (70px) into overflow
    expect(computeVisibleTabCount({
      headerWidth: 290,
      copyWidth: 24,
      moreWidth: 72,
      headerGap: 12,
      tabGap: 12,
      tabWidths,
      maxVisible: 4,
    })).toBe(3)
  })

  it('defaults to 4 visible tabs and reflows visible tabs when selecting a long overflow label like React Native', () => {
    document.body.innerHTML = `
      <div data-framework-tabs-container>
        <div data-impl-header>
          <div role="tablist" aria-label="Frameworks">
            <button type="button" role="tab" data-impl-toggle="react" aria-selected="true">React</button>
            <button type="button" role="tab" data-impl-toggle="vue" aria-selected="false">Vue</button>
            <button type="button" role="tab" data-impl-toggle="svelte" aria-selected="false">Svelte</button>
            <button type="button" role="tab" data-impl-toggle="angular" aria-selected="false">Angular</button>
            <button type="button" role="tab" data-impl-toggle="astro" aria-selected="false">Astro</button>
            <button type="button" role="tab" data-impl-toggle="react-native" aria-selected="false">React Native</button>
          </div>
          <div class="relative">
            <button type="button" data-dropdown-trigger="frameworks-modal" data-more-active="false">
              <span data-impl-more-label data-default-label="Astro">Astro</span>
            </button>
            <div data-dropdown="frameworks-modal" role="menu">
              <button type="button" role="menuitemradio" data-impl-toggle="react" data-impl-overflow="true" data-impl-label="React">React</button>
              <button type="button" role="menuitemradio" data-impl-toggle="vue" data-impl-overflow="true" data-impl-label="Vue">Vue</button>
              <button type="button" role="menuitemradio" data-impl-toggle="svelte" data-impl-overflow="true" data-impl-label="Svelte">Svelte</button>
              <button type="button" role="menuitemradio" data-impl-toggle="angular" data-impl-overflow="true" data-impl-label="Angular">Angular</button>
              <button type="button" role="menuitemradio" data-impl-toggle="astro" data-impl-overflow="true" data-impl-label="Astro">Astro</button>
              <button type="button" role="menuitemradio" data-impl-toggle="react-native" data-impl-overflow="true" data-impl-label="React Native">React Native</button>
            </div>
          </div>
          <button type="button" data-copy-impl>Copy</button>
        </div>
        <pre data-impl-display></pre>
      </div>
    `

    const container = document.querySelector('[data-framework-tabs-container]')
    const header = container.querySelector('[data-impl-header]')
    const moreTrigger = container.querySelector('[data-dropdown-trigger]')
    const moreWrapper = moreTrigger.parentElement
    const moreLabel = container.querySelector('[data-impl-more-label]')
    const copyBtn = container.querySelector('[data-copy-impl]')
    const tabEls = Array.from(container.querySelectorAll('[role="tab"]'))

    const widths = {
      'react': 44,
      'vue': 30,
      'svelte': 48,
      'angular': 62,
      'astro': 42,
      'react-native': 102,
    }

    vi.spyOn(header, 'getBoundingClientRect').mockReturnValue({ width: 345 })
    vi.spyOn(copyBtn, 'getBoundingClientRect').mockReturnValue({ width: 20 })
    tabEls.forEach((tab) => {
      vi.spyOn(tab, 'getBoundingClientRect').mockReturnValue({ width: widths[tab.dataset.implToggle] })
    })
    vi.spyOn(moreWrapper, 'getBoundingClientRect').mockImplementation(() => ({
      width: moreLabel.textContent === 'React Native'
        ? 120
        : 62,
    }))

    const tabsController = initTabsFramework(container, 'star')
    cleanups.push(() => tabsController.destroy())

    // With headerWidth=345 and Astro=62, all 4 default tabs (44+12+30+12+48+12+62=220 <= 345-20-62-24=239) fit, capped at 4
    expect(tabEls.filter(tab => !tab.hidden).map(tab => tab.dataset.implToggle)).toEqual(['react', 'vue', 'svelte', 'angular'])
    expect(moreLabel.textContent).toBe('Astro')

    // Selecting React Native widens trigger to 120px (budget=345-20-120-24=181), pushing Angular into overflow to prevent overlap
    const rnItem = container.querySelector('[data-impl-overflow="true"][data-impl-toggle="react-native"]')
    rnItem.click()

    expect(tabEls.filter(tab => !tab.hidden).map(tab => tab.dataset.implToggle)).toEqual(['react', 'vue', 'svelte'])
    expect(container.querySelector('[role="tab"][data-impl-toggle="angular"]').classList.contains('hidden')).toBe(true)
    expect(container.querySelector('[data-impl-overflow="true"][data-impl-toggle="angular"]').hidden).toBe(false)
    expect(moreTrigger.dataset.moreActive).toBe('true')
    expect(moreLabel.textContent).toBe('React Native')
  })

  it('clamps and flips dropdown placement within mobile viewport bounds', () => {
    // Left-aligned trigger near right edge of 375px viewport flips/clamps cleanly inside [16, 359]
    const mobileRightEdge = computeDropdownPlacement({
      viewportWidth: 375,
      viewportHeight: 667,
      triggerRect: {
        left: 260,
        right: 330,
        top: 120,
        bottom: 156,
      },
      wrapperRect: { left: 260 },
      panelWidth: 200,
      panelHeight: 180,
      preferRight: false,
    })
    expect(260 + mobileRightEdge.left).toBeGreaterThanOrEqual(16)
    expect(260 + mobileRightEdge.left + 200).toBeLessThanOrEqual(359)
    expect(mobileRightEdge.flipUp).toBe(false)

    // Right-aligned trigger near left edge clamps so it never overflows left
    const mobileLeftEdge = computeDropdownPlacement({
      viewportWidth: 320,
      viewportHeight: 667,
      triggerRect: {
        left: 20,
        right: 80,
        top: 120,
        bottom: 156,
      },
      wrapperRect: { left: 20 },
      panelWidth: 200,
      panelHeight: 180,
      preferRight: true,
    })
    expect(20 + mobileLeftEdge.left).toBeGreaterThanOrEqual(16)
    expect(20 + mobileLeftEdge.left + 200).toBeLessThanOrEqual(304)

    // Trigger near bottom of viewport flips upward when more space is available above
    const bottomFlip = computeDropdownPlacement({
      viewportWidth: 375,
      viewportHeight: 500,
      triggerRect: {
        left: 200,
        right: 340,
        top: 420,
        bottom: 468,
      },
      wrapperRect: { left: 200 },
      panelWidth: 200,
      panelHeight: 180,
      preferRight: true,
    })
    expect(bottomFlip.flipUp).toBe(true)
    expect(bottomFlip.maxHeight).toBe(396)
  })

  it('sets --dropdown-available-h without inline maxHeight and clears temporary display', () => {
    const style = document.createElement('style')
    style.textContent = '.test-dropdown-panel { display: none; }'
    document.head.appendChild(style)

    document.body.innerHTML = `
      <div data-root>
        <div class="relative" data-wrapper>
          <button type="button" data-dropdown-trigger="categories">Categories</button>
          <div class="test-dropdown-panel" data-dropdown="categories" role="menu">
            <button type="button" data-category="all">All</button>
          </div>
        </div>
      </div>
    `

    const root = document.querySelector('[data-root]')
    const wrapper = root.querySelector('[data-wrapper]')
    const trigger = root.querySelector('[data-dropdown-trigger="categories"]')
    const panel = root.querySelector('[data-dropdown="categories"]')

    let viewportHeight = 800
    let displayDuringMeasure = ''

    const clientWidthDescriptor = Object.getOwnPropertyDescriptor(document.documentElement, 'clientWidth')
    const clientHeightDescriptor = Object.getOwnPropertyDescriptor(document.documentElement, 'clientHeight')
    Object.defineProperty(document.documentElement, 'clientWidth', {
      configurable: true,
      get: () => 1200,
    })
    Object.defineProperty(document.documentElement, 'clientHeight', {
      configurable: true,
      get: () => viewportHeight,
    })
    Object.defineProperty(panel, 'offsetParent', {
      configurable: true,
      get: () => wrapper,
    })
    Object.defineProperty(panel, 'offsetWidth', {
      configurable: true,
      get: () => {
        displayDuringMeasure = panel.style.display
        return 220
      },
    })
    Object.defineProperty(panel, 'offsetHeight', {
      configurable: true,
      get: () => 300,
    })

    vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue({
      left: 40,
      right: 200,
      top: 150,
      bottom: 200,
    })
    vi.spyOn(wrapper, 'getBoundingClientRect').mockReturnValue({ left: 40 })

    const cleanupDropdowns = initDropdowns(root)
    try {
      // 800 - 200 - 8 (gap) - 16 (margin) = 576
      trigger.click()
      expect(displayDuringMeasure).toBe('flex')
      expect(panel.style.display).toBe('')
      expect(panel.style.maxHeight).toBe('')
      expect(panel.style.getPropertyValue('--dropdown-available-h')).toBe('576px')

      // 400 - 200 - 8 (gap) - 16 (margin) = 176
      trigger.click()
      viewportHeight = 400
      trigger.click()
      expect(panel.style.display).toBe('')
      expect(panel.style.maxHeight).toBe('')
      expect(panel.style.getPropertyValue('--dropdown-available-h')).toBe('176px')
    }
    finally {
      cleanupDropdowns()
      style.remove()
      if (clientWidthDescriptor)
        Object.defineProperty(document.documentElement, 'clientWidth', clientWidthDescriptor)
      else
        delete document.documentElement.clientWidth
      if (clientHeightDescriptor)
        Object.defineProperty(document.documentElement, 'clientHeight', clientHeightDescriptor)
      else
        delete document.documentElement.clientHeight
    }
  })

  it('closes nested dropdown on Escape without closing the open icon modal', () => {
    document.body.innerHTML = `
      <div data-icon-grid>
        <article data-name="star" class="icon-card">
          <button type="button" data-open-icon-modal>
            <span class="icon-preview" data-icon-svg-host>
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
    cleanups.push(initIconModal(root))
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

  it('toggles data-copied on [data-copy-impl] and [data-action-copy-svg] and clears on expiry or icon switch', async () => {
    vi.useFakeTimers()
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })

    document.body.innerHTML = `
      <div data-framework-tabs-container>
        <div data-impl-header>
          <div role="tablist" aria-label="Frameworks">
            <button type="button" role="tab" data-impl-toggle="react" aria-selected="true">React</button>
          </div>
          <button type="button" data-copy-impl>Copy</button>
        </div>
        <pre data-impl-display></pre>
      </div>
      <div data-actions-root>
        <button type="button" data-action-copy-svg>Copy SVG</button>
      </div>
    `

    const container = document.querySelector('[data-framework-tabs-container]')
    const controller = initTabsFramework(container, 'star')
    cleanups.push(() => controller.destroy())

    const copyImplBtn = container.querySelector('[data-copy-impl]')
    copyImplBtn.click()
    await vi.advanceTimersByTimeAsync(0)
    expect(copyImplBtn.dataset.copied).toBe('true')

    // Switching icon clears copied indicator immediately
    controller.updateIconName('moon')
    expect(copyImplBtn.dataset.copied).toBeUndefined()

    copyImplBtn.click()
    await vi.advanceTimersByTimeAsync(0)
    expect(copyImplBtn.dataset.copied).toBe('true')
    await vi.advanceTimersByTimeAsync(1500)
    expect(copyImplBtn.dataset.copied).toBeUndefined()

    const actionsRoot = document.querySelector('[data-actions-root]')
    const copySvgBtn = actionsRoot.querySelector('[data-action-copy-svg]')
    const svg = new DOMParser()
      .parseFromString('<svg viewBox="0 0 24 24"><path d="M5 12h14" /></svg>', 'image/svg+xml')
      .querySelector('svg')

    cleanups.push(bindIconActionButtons(actionsRoot, () => ({ svg, name: 'star' })))
    copySvgBtn.click()
    await vi.advanceTimersByTimeAsync(0)
    expect(copySvgBtn.dataset.copied).toBe('true')
    await vi.advanceTimersByTimeAsync(1500)
    expect(copySvgBtn.dataset.copied).toBeUndefined()
  })
})
