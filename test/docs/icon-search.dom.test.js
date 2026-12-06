import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { initIconSearch } from '../../docs/src/features/icon-grid/iconSearch.ts'

const SEARCH_PAYLOAD = {
  icons: [
    {
      name: 'arrow-home',
      title: 'Arrow Home',
      categories: ['arrows'],
      tags: ['navigation'],
      keywords: ['back'],
    },
    {
      name: 'alarm-clock',
      title: 'Alarm Clock',
      categories: ['devices'],
      tags: ['time'],
      keywords: ['watch'],
    },
    {
      name: 'home',
      title: 'Home',
      categories: ['general', 'navigation'],
      tags: ['house'],
      keywords: ['main'],
    },
  ],
  categories: [
    { name: 'arrows', icon: 'arrow-home' },
    { name: 'devices', icon: 'alarm-clock' },
    { name: 'general', icon: 'home' },
    { name: 'navigation', icon: 'home' },
  ],
}

function createSearchDom({ hideOriginalSvg = false } = {}) {
  const hiddenSvgClass = hideOriginalSvg ? ' class="hidden!"' : ''

  document.body.innerHTML = `
    <div data-icon-grid>
      <div class="icon-filters">
        <button type="button" data-dropdown-trigger="categories">
          <span data-category-icon><svg viewBox="0 0 24 24"><path d="M3 3h18" /></svg></span>
          <span data-category-label>All categories</span>
        </button>
        <div data-dropdown="categories">
          <button type="button" data-category="all" class="dropdown-item-active" aria-current="true">
            <span class="truncate">All categories</span>
          </button>
          <button type="button" data-category="arrows" aria-current="false">
            <span class="truncate">Arrows</span>
          </button>
          <button type="button" data-category="devices" aria-current="false">
            <span class="truncate">Devices</span>
          </button>
          <button type="button" data-category="general" aria-current="false">
            <span class="truncate">General</span>
          </button>
          <button type="button" data-category="navigation" aria-current="false">
            <span class="truncate">Navigation</span>
          </button>
        </div>
        <button type="button" data-clear-category hidden>Clear</button>
        <input data-icon-search type="text" />
      </div>

      <div data-search-view hidden>
        <section data-search-primary>
          <h2>
            <span data-search-primary-title>Results</span>
            <span data-search-primary-count>0</span>
          </h2>
          <p data-search-primary-empty hidden></p>
          <div data-search-primary-grid></div>
        </section>

        <section data-search-secondary hidden>
          <h2>Other categories <span data-search-secondary-count>0</span></h2>
          <button type="button" data-clear-category-inline>Show all categories</button>
          <div data-search-secondary-grid></div>
        </section>
      </div>

      <section data-section="arrows">
        <h2>Arrows <span data-section-count>1</span></h2>
        <article data-name="arrow-home" class="icon-card">
          <span class="icon-preview"><svg${hiddenSvgClass} viewBox="0 0 24 24"><path d="M5 12h14" /></svg></span>
        </article>
      </section>

      <section data-section="devices">
        <h2>Devices <span data-section-count>1</span></h2>
        <article data-name="alarm-clock" class="icon-card">
          <span class="icon-preview"><svg${hiddenSvgClass} viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /></svg></span>
        </article>
      </section>

      <section data-section="general">
        <h2>General <span data-section-count>1</span></h2>
        <article data-name="home" class="icon-card">
          <span class="icon-preview"><svg${hiddenSvgClass} viewBox="0 0 24 24"><path d="M3 10l9-7 9 7" /></svg></span>
        </article>
      </section>

      <section data-section="navigation">
        <h2>Navigation <span data-section-count>1</span></h2>
        <article data-name="home" class="icon-card">
          <span class="icon-preview"><svg${hiddenSvgClass} viewBox="0 0 24 24"><path d="M3 10l9-7 9 7" /></svg></span>
        </article>
      </section>

      <p data-icon-empty class="hidden">No icons found</p>
    </div>
  `

  return document.querySelector('[data-icon-grid]')
}

async function flushSearchIndex() {
  await Promise.resolve()
  await Promise.resolve()
}

describe('docs iconSearch relevance, Enfoque A, and URL sync', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
    window.history.replaceState(null, '', '/')
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      json: async () => SEARCH_PAYLOAD,
    })))
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('ranks exact matches first in a deduplicated flat view and strips !hidden from cloned SVGs', async () => {
    vi.useFakeTimers()
    const root = createSearchDom({ hideOriginalSvg: true })
    initIconSearch(root)
    await flushSearchIndex()

    const searchInput = root.querySelector('[data-icon-search]')
    searchInput.value = 'home'
    searchInput.dispatchEvent(new Event('input', { bubbles: true }))
    await vi.advanceTimersByTimeAsync(300)

    const primaryCards = [
      ...root.querySelectorAll('[data-search-primary-grid] [data-name]'),
    ]
    expect(primaryCards.map(el => el.dataset.name)).toEqual(['home', 'arrow-home'])
    expect(primaryCards[0].querySelector('.icon-preview svg').classList.contains('!hidden')).toBe(false)
    expect(root.querySelector('[data-search-view]').hidden).toBe(false)
    expect(root.querySelector('[data-search-secondary]').hidden).toBe(true)

    const sections = [
      ...root.querySelectorAll('section[data-section]'),
    ]
    expect(sections.every(section => section.classList.contains('hidden'))).toBe(true)
  })

  it('applies Enfoque A for active categories and supports 1-click clearing', async () => {
    vi.useFakeTimers()
    const root = createSearchDom()
    initIconSearch(root)
    await flushSearchIndex()

    const searchInput = root.querySelector('[data-icon-search]')
    const clearButton = root.querySelector('[data-clear-category]')
    const trigger = root.querySelector('[data-dropdown-trigger="categories"]')

    root.querySelector('[data-category="arrows"]').click()
    expect(trigger.classList.contains('dropdown-trigger-active')).toBe(true)
    expect(clearButton.hidden).toBe(false)

    searchInput.value = 'home'
    searchInput.dispatchEvent(new Event('input', { bubbles: true }))
    await vi.advanceTimersByTimeAsync(300)

    expect(root.querySelector('[data-search-primary-title]').textContent).toBe('Arrows')
    expect(root.querySelector('[data-search-primary-count]').textContent).toBe('1')
    expect([
      ...root.querySelectorAll('[data-search-primary-grid] [data-name]'),
    ].map(el => el.dataset.name)).toEqual(['arrow-home'])
    expect(root.querySelector('[data-search-secondary]').hidden).toBe(false)
    expect(root.querySelector('[data-search-secondary-count]').textContent).toBe('1')
    expect([
      ...root.querySelectorAll('[data-search-secondary-grid] [data-name]'),
    ].map(el => el.dataset.name)).toEqual(['home'])

    // Category with 0 matches still surfaces matches in other categories without showing global empty state
    root.querySelector('[data-category="devices"]').click()
    expect(root.querySelector('[data-search-primary-empty]').hidden).toBe(false)
    expect(root.querySelector('[data-search-primary-empty]').textContent).toContain('Devices')
    expect(root.querySelector('[data-search-primary-grid]').hidden).toBe(true)
    expect(root.querySelector('[data-icon-empty]').classList.contains('hidden')).toBe(true)
    expect([
      ...root.querySelectorAll('[data-search-secondary-grid] [data-name]'),
    ].map(el => el.dataset.name)).toEqual(['home', 'arrow-home'])

    // Inline clear resets category while preserving query
    root.querySelector('[data-clear-category-inline]').click()
    expect(clearButton.hidden).toBe(true)
    expect(trigger.classList.contains('dropdown-trigger-active')).toBe(false)
    expect(root.querySelector('[data-search-secondary]').hidden).toBe(true)
    expect([
      ...root.querySelectorAll('[data-search-primary-grid] [data-name]'),
    ].map(el => el.dataset.name)).toEqual(['home', 'arrow-home'])
  })

  it('hydrates initial ?category and ?q from URL and syncs changes via history.replaceState', async () => {
    vi.useFakeTimers()
    window.history.replaceState(null, '', '/?category=arrows&q=home#icons')

    const root = createSearchDom()
    initIconSearch(root)
    await flushSearchIndex()

    expect(root.querySelector('[data-icon-search]').value).toBe('home')
    expect(root.querySelector('[data-clear-category]').hidden).toBe(false)
    expect([
      ...root.querySelectorAll('[data-search-primary-grid] [data-name]'),
    ].map(el => el.dataset.name)).toEqual(['arrow-home'])
    expect([
      ...root.querySelectorAll('[data-search-secondary-grid] [data-name]'),
    ].map(el => el.dataset.name)).toEqual(['home'])

    root.querySelector('[data-clear-category]').click()
    expect(window.location.search).toBe('?q=home')
    expect(window.location.hash).toBe('#icons')

    const searchInput = root.querySelector('[data-icon-search]')
    searchInput.value = ''
    searchInput.dispatchEvent(new Event('input', { bubbles: true }))
    await vi.advanceTimersByTimeAsync(300)

    expect(window.location.search).toBe('')
  })
})
