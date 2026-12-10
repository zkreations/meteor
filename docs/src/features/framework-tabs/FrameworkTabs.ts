import type { FrameworkKey } from '@meteor-shared/packages-registry'
import { formatFrameworkSnippet } from '@meteor-shared/packages-registry'
import { clearCopiedState, copyText, flashCopiedState } from '@shared/dom/clipboard'

export type FwKey = FrameworkKey

const STORAGE_KEY = 'meteor-framework'
const ARROW_KEYS = new Set([
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
])

function readStoredFramework(): FwKey | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return value ? (value as FwKey) : null
  }
  catch {
    return null
  }
}

function writeStoredFramework(key: FwKey): void {
  try {
    localStorage.setItem(STORAGE_KEY, key)
  }
  catch {
    // Ignore storage quota or private browsing errors.
  }
}

export function snippet(name: string, fw: FwKey): string {
  return formatFrameworkSnippet(name, fw)
}

export interface TabOverflowInput {
  headerWidth: number
  copyWidth: number
  moreWidth: number
  headerGap: number
  tabGap: number
  tabWidths: number[]
  maxVisible?: number
}

/** Computes how many tabs fit in the header without triggering horizontal scroll. */
export function computeVisibleTabCount(input: TabOverflowInput): number {
  const {
    headerWidth,
    copyWidth,
    moreWidth,
    headerGap,
    tabGap,
    tabWidths,
    maxVisible = tabWidths.length,
  } = input

  const cap = Math.max(0, Math.min(maxVisible, tabWidths.length))
  if (tabWidths.length === 0)
    return 0

  if (cap >= tabWidths.length) {
    const totalTabsWidth = tabWidths.reduce((sum, w, idx) => sum + w + (idx > 0
      ? tabGap
      : 0), 0)
    const budgetWithoutMore = headerWidth - copyWidth - headerGap
    if (totalTabsWidth <= budgetWithoutMore)
      return tabWidths.length
  }

  const budgetWithMore = headerWidth - copyWidth - moreWidth - headerGap * 2
  if (budgetWithMore <= 0)
    return 0

  let used = 0
  let visible = 0
  for (let i = 0; i < cap; i += 1) {
    const nextWidth = visible === 0
      ? tabWidths[i]
      : used + tabGap + tabWidths[i]
    if (nextWidth > budgetWithMore)
      break
    used = nextWidth
    visible += 1
  }

  return visible
}

function setElementHidden(el: HTMLElement, hidden: boolean): void {
  el.hidden = hidden
  el.classList.toggle('hidden', hidden)
}

function measureElementWidth(el: HTMLElement): number {
  const rectWidth = el.getBoundingClientRect().width
  return rectWidth > 0
    ? Math.ceil(rectWidth)
    : el.offsetWidth
}

function resolveArrowTabIndex(key: string, currentIndex: number, count: number): number {
  if (key === 'Home')
    return 0
  if (key === 'End')
    return count - 1
  if (key === 'ArrowRight') {
    return currentIndex === -1
      ? 0
      : (currentIndex + 1) % count
  }
  return currentIndex === -1
    ? count - 1
    : (currentIndex - 1 + count) % count
}

function syncTabsAccessibility(
  tabs: readonly HTMLButtonElement[],
  overflowItems: readonly HTMLButtonElement[],
  moreTrigger: HTMLButtonElement | null,
  moreLabel: HTMLElement | null,
  defaultMoreLabel: string,
  key: FwKey,
): void {
  const isVisibleTab = tabs.some(b => !b.hidden && b.dataset.implToggle === key)
  const firstVisibleTab = tabs.find(b => !b.hidden)

  tabs.forEach((b) => {
    const selected = !b.hidden && b.dataset.implToggle === key
    b.setAttribute('aria-selected', String(selected))
    b.tabIndex = isVisibleTab
      ? (selected
          ? 0
          : -1)
      : (b === firstVisibleTab
          ? 0
          : -1)
  })

  let activeOverflowLabel = ''
  overflowItems.forEach((b) => {
    const selected = !b.hidden && b.dataset.implToggle === key
    if (selected)
      activeOverflowLabel = b.dataset.implLabel || b.textContent?.trim() || key

    b.setAttribute('aria-checked', String(selected))
    b.classList.toggle('dropdown-item-active', selected)
    b.querySelector('[data-impl-check]')?.classList.toggle('invisible', !selected)
  })

  if (moreTrigger) {
    const firstVisibleOverflow = overflowItems.find(item => !item.hidden)
    const fallbackLabel = firstVisibleOverflow?.dataset.implLabel
      || firstVisibleOverflow?.textContent?.trim()
      || defaultMoreLabel
    const showOverflowActive = !isVisibleTab && Boolean(activeOverflowLabel)
    moreTrigger.dataset.moreActive = String(showOverflowActive)
    if (moreLabel) {
      moreLabel.textContent = showOverflowActive
        ? activeOverflowLabel
        : fallbackLabel
    }
  }
}

export function initTabsFramework(container: HTMLElement, initialName: string = '') {
  const implDisplay = container.querySelector<HTMLElement>('[data-impl-display]')
  const staticContents = Array.from(container.querySelectorAll<HTMLElement>('[data-impl-content]'))
  const implButtons = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-impl-toggle]'))
  const header = container.querySelector<HTMLElement>('[data-impl-header]')
  const tablist = container.querySelector<HTMLElement>('[role="tablist"]')
  const tabs = implButtons.filter(b => b.getAttribute('role') === 'tab')
  const overflowItems = implButtons.filter(b => b.dataset.implOverflow === 'true')
  const moreTrigger = container.querySelector<HTMLButtonElement>('[data-dropdown-trigger]')
  const moreWrapper = moreTrigger?.parentElement instanceof HTMLElement
    ? moreTrigger.parentElement
    : null
  const moreLabel = container.querySelector<HTMLElement>('[data-impl-more-label]')
  const defaultMoreLabel = moreLabel?.dataset.defaultLabel || overflowItems[0]?.dataset.implLabel || ''
  const copyImplBtn = container.querySelector<HTMLButtonElement>('[data-copy-impl]')

  const maxVisibleAttr = Number.parseInt(container.dataset.maxVisible ?? '', 10)
  const maxVisible = Number.isFinite(maxVisibleAttr) && maxVisibleAttr > 0
    ? Math.min(maxVisibleAttr, tabs.length)
    : Math.min(4, tabs.length)

  const availableKeys = new Set(implButtons.map(b => b.dataset.implToggle).filter(Boolean))
  const storedFw = readStoredFramework()
  const domSelected = (
    container.querySelector<HTMLButtonElement>('[data-impl-toggle][aria-selected="true"]')
    ?? container.querySelector<HTMLButtonElement>('[data-impl-toggle][aria-checked="true"]')
  )?.dataset.implToggle as FwKey | undefined

  let currentName = initialName
  let currentFw: FwKey = (storedFw && availableKeys.has(storedFw))
    ? storedFw
    : (domSelected || (implButtons[0]?.dataset.implToggle as FwKey) || 'react')
  let destroyed = false

  const updateDisplay = () => {
    if (implDisplay) {
      if (currentName)
        implDisplay.textContent = snippet(currentName, currentFw)
      return
    }

    staticContents.forEach((el) => {
      el.classList.toggle('hidden', el.dataset.implFw !== currentFw)
    })
  }

  const getActiveContent = (): string => {
    if (implDisplay)
      return implDisplay.textContent ?? ''

    return staticContents.find(el => el.dataset.implFw === currentFw)?.textContent ?? ''
  }

  const syncSelection = () => {
    syncTabsAccessibility(tabs, overflowItems, moreTrigger, moreLabel, defaultMoreLabel, currentFw)
  }

  const resolveVisibleTabCount = (
    headerWidth: number,
    headerGap: number,
    tabGap: number,
    copyWidth: number,
    tabWidths: number[],
  ): number => {
    const currentIndex = tabs.findIndex(t => t.dataset.implToggle === currentFw)
    const activeItemLabel = currentIndex >= 0
      ? (overflowItems[currentIndex]?.dataset.implLabel || tabs[currentIndex]?.textContent?.trim() || '')
      : ''

    let visibleCount = Math.min(maxVisible, tabs.length)
    if (!moreWrapper)
      return visibleCount

    setElementHidden(moreWrapper, false)

    let candidateLabel = currentIndex >= maxVisible && activeItemLabel
      ? activeItemLabel
      : (overflowItems[maxVisible]?.dataset.implLabel || defaultMoreLabel)

    for (let pass = 0; pass < 3; pass += 1) {
      if (moreLabel && candidateLabel)
        moreLabel.textContent = candidateLabel

      const moreWidth = measureElementWidth(moreWrapper)
      visibleCount = computeVisibleTabCount({
        headerWidth,
        copyWidth,
        moreWidth,
        headerGap,
        tabGap,
        tabWidths,
        maxVisible,
      })

      const isOverflowSelected = currentIndex >= visibleCount || currentIndex === -1
      const nextLabel = isOverflowSelected && activeItemLabel
        ? activeItemLabel
        : (overflowItems[visibleCount]?.dataset.implLabel || overflowItems[visibleCount]?.textContent?.trim() || defaultMoreLabel)

      if (!nextLabel || nextLabel === candidateLabel || visibleCount >= tabs.length)
        break

      candidateLabel = nextLabel
    }

    setElementHidden(moreWrapper, visibleCount >= tabs.length)
    return visibleCount
  }

  const layoutTabs = () => {
    if (!header || !tablist || tabs.length === 0) {
      syncSelection()
      return
    }

    const headerRectWidth = header.getBoundingClientRect().width
    const headerWidth = headerRectWidth > 0
      ? Math.floor(headerRectWidth)
      : header.clientWidth

    if (headerWidth === 0) {
      const fallbackVisible = Math.min(maxVisible, tabs.length)
      tabs.forEach((tab, index) => setElementHidden(tab, index >= fallbackVisible))
      overflowItems.forEach((item, index) => setElementHidden(item, index < fallbackVisible))
      if (moreWrapper)
        setElementHidden(moreWrapper, fallbackVisible >= tabs.length)
      syncSelection()
      return
    }

    const headerGap = Number.parseFloat(getComputedStyle(header).columnGap) || 12
    const tabGap = Number.parseFloat(getComputedStyle(tablist).columnGap) || 12
    const copyWidth = copyImplBtn
      ? measureElementWidth(copyImplBtn)
      : 0

    tabs.forEach(tab => setElementHidden(tab, false))
    const tabWidths = tabs.map(tab => measureElementWidth(tab))
    const visibleCount = resolveVisibleTabCount(headerWidth, headerGap, tabGap, copyWidth, tabWidths)

    tabs.forEach((tab, index) => setElementHidden(tab, index >= visibleCount))
    overflowItems.forEach((item, index) => setElementHidden(item, index < visibleCount))

    syncSelection()
  }

  const setFw = (key: FwKey, persist = true) => {
    currentFw = key
    layoutTabs()
    updateDisplay()
    if (persist)
      writeStoredFramework(key)
  }

  const handleButtonClick = (event: MouseEvent) => {
    const button = event.currentTarget as HTMLButtonElement
    setFw(button.dataset.implToggle as FwKey)
  }

  const handleTablistKeydown = (e: KeyboardEvent) => {
    const visibleTabs = tabs.filter(tab => !tab.hidden)
    if (visibleTabs.length === 0 || !ARROW_KEYS.has(e.key))
      return

    e.preventDefault()
    const currentIndex = visibleTabs.indexOf(document.activeElement as HTMLButtonElement)
    const nextIndex = resolveArrowTabIndex(e.key, currentIndex, visibleTabs.length)
    const targetTab = visibleTabs[nextIndex]
    if (!targetTab)
      return

    targetTab.focus()
    setFw(targetTab.dataset.implToggle as FwKey)
  }

  const handleCopyClick = async () => {
    const content = getActiveContent()
    if (!content)
      return

    const copied = await copyText(content, 'Implementation copied!', 'Failed to copy implementation.')
    if (copied && !destroyed) {
      flashCopiedState(copyImplBtn)
    }
  }

  implButtons.forEach(b => b.addEventListener('click', handleButtonClick))
  tablist?.addEventListener('keydown', handleTablistKeydown)
  copyImplBtn?.addEventListener('click', handleCopyClick)

  let resizeObserver: ResizeObserver | null = null
  if (header && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => layoutTabs())
    resizeObserver.observe(header)
  }

  if (typeof document !== 'undefined' && 'fonts' in document) {
    void document.fonts.ready.then(() => {
      if (!destroyed)
        layoutTabs()
    })
  }

  layoutTabs()
  updateDisplay()

  return {
    updateIconName: (newName: string) => {
      currentName = newName
      clearCopiedState(copyImplBtn)
      layoutTabs()
      updateDisplay()
    },
    getCurrentFramework: () => currentFw,
    destroy: () => {
      destroyed = true
      clearCopiedState(copyImplBtn)
      resizeObserver?.disconnect()
      implButtons.forEach(b => b.removeEventListener('click', handleButtonClick))
      tablist?.removeEventListener('keydown', handleTablistKeydown)
      copyImplBtn?.removeEventListener('click', handleCopyClick)
    },
  }
}
