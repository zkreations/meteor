import type { IconPayload, SearchableIcon, SearchAPIResponse } from './iconSearchMatch'
import { debounce } from '@shared/debounce'
import { getIconSvgByName } from '@shared/dom/iconRegistry'
import { ICON_CATEGORY_CHANGE } from '@shared/events/iconCategoryChange'
import { capitalize, normalize } from '@shared/stringCase'
import { cloneSvg } from '@shared/svg/svg'
import { partitionRankedResults, rankIcons } from './iconSearchMatch'

interface SectionCacheEntry {
  cards: HTMLElement[]
  countEl: Element | null
}

async function fetchSearchIndex(): Promise<SearchAPIResponse | null> {
  try {
    const response = await fetch('/api/icons-search.json')
    return response.ok
      ? await response.json()
      : null
  }
  catch (error) {
    console.error('Failed to load icons search index', error)
    return null
  }
}

function buildCatalogIndex(root: HTMLElement) {
  const sections = [
    ...root.querySelectorAll<HTMLElement>('section[data-section]'),
  ]
  const cardTemplateByName = new Map<string, HTMLElement>()
  const fallbackIconsByName = new Map<string, IconPayload>()
  const sectionCache = new Map<HTMLElement, SectionCacheEntry>()

  sections.forEach((section) => {
    const sectionCategory = section.dataset.section ?? ''
    const cards = [
      ...section.querySelectorAll<HTMLElement>('[data-name]'),
    ]

    sectionCache.set(section, {
      cards,
      countEl: section.querySelector('[data-section-count]'),
    })

    for (const card of cards) {
      const name = card.dataset.name
      if (!name)
        continue

      if (!cardTemplateByName.has(name)) {
        cardTemplateByName.set(name, card)
      }

      const existing = fallbackIconsByName.get(name)
      if (existing) {
        if (sectionCategory && !existing.categories.includes(sectionCategory)) {
          existing.categories.push(sectionCategory)
        }
      }
      else {
        fallbackIconsByName.set(name, {
          name,
          categories: sectionCategory
            ? [sectionCategory]
            : [],
          tags: [],
          keywords: [],
        })
      }
    }
  })

  return {
    sections,
    sectionCache,
    cardTemplateByName,
    fallbackIconsByName,
  }
}

function createSearchCard(template: HTMLElement | undefined): HTMLElement | null {
  if (!template)
    return null

  const clone = template.cloneNode(true) as HTMLElement
  clone.querySelector('.icon-preview svg')?.classList.remove('hidden!')
  return clone
}

function syncUrlParams(activeCategory: string, queryValue: string): void {
  const url = new URL(window.location.href)

  if (activeCategory === 'all') {
    url.searchParams.delete('category')
  }
  else {
    url.searchParams.set('category', activeCategory)
  }

  if (queryValue) {
    url.searchParams.set('q', queryValue)
  }
  else {
    url.searchParams.delete('q')
  }

  if (url.href !== window.location.href) {
    window.history.replaceState(null, '', url)
  }
}

function dispatchCategoryChange(svg: SVGElement | null, name: string | null): void {
  document.dispatchEvent(new CustomEvent(ICON_CATEGORY_CHANGE, {
    detail: { svg, name },
  }))
}

export function initIconSearch(root: HTMLElement): () => void {
  const searchInput = root.querySelector<HTMLInputElement>('[data-icon-search]')
  const emptyState = root.querySelector<HTMLElement>('[data-icon-empty]')
  const categoryLabel = root.querySelector('[data-category-label]')
  const categoryIconSlot = root.querySelector<HTMLElement>('[data-category-icon]')
  const searchView = root.querySelector<HTMLElement>('[data-search-view]')
  const searchPrimaryTitle = root.querySelector('[data-search-primary-title]')
  const searchPrimaryCount = root.querySelector('[data-search-primary-count]')
  const searchPrimaryEmpty = root.querySelector<HTMLElement>('[data-search-primary-empty]')
  const searchPrimaryGrid = root.querySelector<HTMLElement>('[data-search-primary-grid]')
  const searchSecondary = root.querySelector<HTMLElement>('[data-search-secondary]')
  const searchSecondaryCount = root.querySelector('[data-search-secondary-count]')
  const searchSecondaryGrid = root.querySelector<HTMLElement>('[data-search-secondary-grid]')

  const categoryButtons = [
    ...root.querySelectorAll<HTMLElement>('[data-category]'),
  ]
  const defaultCategoryIcon = categoryIconSlot?.querySelector('svg')?.cloneNode(true) as SVGElement | undefined
  const categoryIconMap = new Map<string, string>()

  const {
    sections,
    sectionCache,
    cardTemplateByName,
    fallbackIconsByName,
  } = buildCatalogIndex(root)

  let loadedIcons: SearchableIcon[] | null = null
  let activeCategory = 'all'
  let destroyed = false

  const getSearchableIcons = (): readonly SearchableIcon[] => {
    return loadedIcons ?? Array.from(fallbackIconsByName.values())
  }

  const getActiveIconSvg = () => {
    const iconName = categoryIconMap.get(activeCategory)
    return iconName
      ? getIconSvgByName(iconName, root)
      : null
  }

  const updateCategoryIcon = () => {
    if (!categoryIconSlot)
      return
    const source = getActiveIconSvg() || defaultCategoryIcon
    categoryIconSlot.replaceChildren(source
      ? cloneSvg(source)
      : '')
  }

  const updateActiveCategoryUI = (selectedButton: HTMLElement | undefined) => {
    categoryButtons.forEach((btn) => {
      const isSelected = btn === selectedButton
      btn.classList.toggle('dropdown-item-active', isSelected)
      btn.setAttribute('aria-current', String(isSelected))
    })

    if (categoryLabel && selectedButton) {
      categoryLabel.textContent = selectedButton.querySelector('span.truncate')?.textContent || 'All categories'
    }
  }

  const mapNamesToCards = (items: readonly SearchableIcon[]): HTMLElement[] => {
    return items
      .map(item => createSearchCard(cardTemplateByName.get(item.name)))
      .filter((card): card is HTMLElement => card !== null)
  }

  const renderCategorySections = () => {
    if (searchView) {
      searchView.hidden = true
    }
    searchPrimaryGrid?.replaceChildren()
    searchSecondaryGrid?.replaceChildren()

    let visibleSections = 0

    for (const section of sections) {
      const sectionCategory = section.dataset.section ?? ''
      const isCategoryMatch = activeCategory === 'all' || sectionCategory === activeCategory
      const { cards, countEl } = sectionCache.get(section)!

      if (!isCategoryMatch) {
        section.classList.add('hidden')
        continue
      }

      if (countEl) {
        countEl.textContent = `${cards.length}`
      }
      section.classList.toggle('hidden', cards.length === 0)
      if (cards.length > 0) {
        visibleSections++
      }
    }

    emptyState?.classList.toggle('hidden', visibleSections > 0)
  }

  const renderPrimarySearchGroup = (inCategory: readonly SearchableIcon[]) => {
    if (!searchPrimaryGrid)
      return

    if (searchPrimaryTitle) {
      searchPrimaryTitle.textContent = activeCategory === 'all'
        ? 'Results'
        : capitalize(activeCategory)
    }
    if (searchPrimaryCount) {
      searchPrimaryCount.textContent = `${inCategory.length}`
    }

    if (inCategory.length > 0) {
      searchPrimaryGrid.replaceChildren(...mapNamesToCards(inCategory))
      searchPrimaryGrid.hidden = false
      if (searchPrimaryEmpty)
        searchPrimaryEmpty.hidden = true
      return
    }

    searchPrimaryGrid.replaceChildren()
    searchPrimaryGrid.hidden = true
    if (searchPrimaryEmpty) {
      searchPrimaryEmpty.textContent = `No matches in ${capitalize(activeCategory)}.`
      searchPrimaryEmpty.hidden = false
    }
  }

  const renderSecondarySearchGroup = (otherCategories: readonly SearchableIcon[]) => {
    if (!searchSecondary || !searchSecondaryGrid)
      return

    if (activeCategory !== 'all' && otherCategories.length > 0) {
      searchSecondaryGrid.replaceChildren(...mapNamesToCards(otherCategories))
      if (searchSecondaryCount)
        searchSecondaryCount.textContent = `${otherCategories.length}`
      searchSecondary.hidden = false
      return
    }

    searchSecondaryGrid.replaceChildren()
    searchSecondary.hidden = true
  }

  const renderSearchResults = (query: string) => {
    if (!searchView || !searchPrimaryGrid) {
      renderCategorySections()
      return
    }

    for (const section of sections) {
      section.classList.add('hidden')
    }

    const ranked = rankIcons(getSearchableIcons(), query)
    const { inCategory, otherCategories } = partitionRankedResults(ranked, activeCategory)

    if (inCategory.length === 0 && otherCategories.length === 0) {
      searchView.hidden = true
      searchPrimaryGrid.replaceChildren()
      searchSecondaryGrid?.replaceChildren()
      emptyState?.classList.remove('hidden')
      return
    }

    emptyState?.classList.add('hidden')
    searchView.hidden = false
    renderPrimarySearchGroup(inCategory)
    renderSecondarySearchGroup(otherCategories)
  }

  const updateVisibleIcons = () => {
    const query = normalize(searchInput?.value ?? '')
    if (!query) {
      renderCategorySections()
      return
    }

    renderSearchResults(query)
  }

  const syncUrl = () => {
    syncUrlParams(activeCategory, searchInput?.value.trim() ?? '')
  }

  const selectCategory = (categoryName: string, { syncUrl: shouldSyncUrl = true, emitEvent = true } = {}) => {
    const targetButton = categoryButtons.find(btn => btn.dataset.category === categoryName)
      ?? categoryButtons.find(btn => btn.dataset.category === 'all')

    activeCategory = targetButton?.dataset.category ?? 'all'

    updateActiveCategoryUI(targetButton)
    updateCategoryIcon()
    updateVisibleIcons()

    if (shouldSyncUrl) {
      syncUrl()
    }

    if (emitEvent) {
      dispatchCategoryChange(getActiveIconSvg(), categoryIconMap.get(activeCategory) ?? null)
    }
  }

  const applyInitialUrlState = () => {
    const params = new URLSearchParams(window.location.search)
    const initialQuery = params.get('q') ?? ''
    const initialCategory = params.get('category') ?? 'all'

    if (searchInput && initialQuery) {
      searchInput.value = initialQuery
    }

    selectCategory(initialCategory, { syncUrl: false, emitEvent: false })
  }

  const handleRootClick = (e: MouseEvent) => {
    const target = e.target as HTMLElement

    if (target.closest('[data-clear-category-inline]')) {
      selectCategory('all')
      return
    }

    const button = target.closest<HTMLElement>('[data-category]')
    if (button) {
      selectCategory(button.dataset.category ?? 'all')
    }
  }

  const handleSearchInput = debounce(() => {
    updateVisibleIcons()
    syncUrl()
  }, 300)

  root.addEventListener('click', handleRootClick)
  searchInput?.addEventListener('input', handleSearchInput)

  applyInitialUrlState()

  void fetchSearchIndex().then((payload) => {
    if (!payload || destroyed)
      return

    loadedIcons = payload.icons
    payload.categories.forEach(({ name, icon }) => categoryIconMap.set(name, icon))

    updateCategoryIcon()
    updateVisibleIcons()

    if (activeCategory !== 'all') {
      dispatchCategoryChange(getActiveIconSvg(), categoryIconMap.get(activeCategory) ?? null)
    }
  })

  return () => {
    destroyed = true
    root.removeEventListener('click', handleRootClick)
    searchInput?.removeEventListener('input', handleSearchInput)
  }
}
