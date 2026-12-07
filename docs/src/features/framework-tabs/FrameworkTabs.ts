import { toPascalCase } from '@shared/stringCase'
import { showToast } from '@shared/ui/toast'

export type FwKey
  = | 'astro'
    | 'react'
    | 'react-native'
    | 'angular'
    | 'preact'
    | 'vue'
    | 'solid'
    | 'svelte'

const STORAGE_KEY = 'meteor-framework'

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
  const ComponentName = toPascalCase(name)
  if (fw === 'vue')
    return `import { ${ComponentName} } from '@meteor-icons/vue'\n\n<${ComponentName} size="24" />`

  if (fw === 'react-native')
    return `import { ${ComponentName} } from '@meteor-icons/react-native'\n\n<${ComponentName} size={24} color="#000" />`

  if (fw === 'angular')
    return `import { MeteorIcon, ${ComponentName} } from '@meteor-icons/angular'\n\n<meteor-icon [icon]="${ComponentName}" [size]="24" />`

  return `import { ${ComponentName} } from '@meteor-icons/${fw}'\n\n<${ComponentName} size={24} />`
}

export function initTabsFramework(container: HTMLElement, initialName: string = '') {
  const implDisplay = container.querySelector<HTMLElement>('[data-impl-display]')
  const staticContents = Array.from(container.querySelectorAll<HTMLElement>('[data-impl-content]'))
  const implButtons = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-impl-toggle]'))
  const tablist = container.querySelector<HTMLElement>('[role="tablist"]')
  const primaryTabs = implButtons.filter(b => b.getAttribute('role') === 'tab')
  const secondaryItems = implButtons.filter(b => b.dataset.implSecondary === 'true')
  const moreTrigger = container.querySelector<HTMLButtonElement>('[data-dropdown-trigger]')
  const moreLabel = container.querySelector<HTMLElement>('[data-impl-more-label]')
  const defaultMoreLabel = moreLabel?.dataset.defaultLabel || secondaryItems[0]?.dataset.implLabel || ''
  const copyImplBtn = container.querySelector<HTMLButtonElement>('[data-copy-impl]')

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

  const syncSelectionState = (key: FwKey) => {
    const isPrimary = primaryTabs.some(b => b.dataset.implToggle === key)

    primaryTabs.forEach((b, index) => {
      const selected = b.dataset.implToggle === key
      b.setAttribute('aria-selected', String(selected))
      b.tabIndex = isPrimary
        ? (selected
            ? 0
            : -1)
        : (index === 0
            ? 0
            : -1)
    })

    let activeSecondaryLabel = ''
    secondaryItems.forEach((b) => {
      const selected = b.dataset.implToggle === key
      if (selected)
        activeSecondaryLabel = b.dataset.implLabel || b.textContent?.trim() || key

      b.setAttribute('aria-checked', String(selected))
      b.classList.toggle('dropdown-item-active', selected)
      b.querySelector('[data-impl-check]')?.classList.toggle('invisible', !selected)
    })

    if (moreTrigger) {
      const showSecondary = !isPrimary && Boolean(activeSecondaryLabel)
      moreTrigger.dataset.moreActive = String(showSecondary)
      if (moreLabel)
        moreLabel.textContent = showSecondary ? activeSecondaryLabel : defaultMoreLabel
    }
  }

  const setFw = (key: FwKey, persist = true) => {
    currentFw = key
    syncSelectionState(key)
    updateDisplay()
    if (persist)
      writeStoredFramework(key)
  }

  implButtons.forEach(b =>
    b.addEventListener('click', () => setFw(b.dataset.implToggle as FwKey)),
  )

  tablist?.addEventListener('keydown', (e) => {
    if (primaryTabs.length === 0)
      return

    if (![
      'ArrowLeft',
      'ArrowRight',
      'Home',
      'End',
    ].includes(e.key)) {
      return
    }

    e.preventDefault()
    const currentIndex = primaryTabs.indexOf(document.activeElement as HTMLButtonElement)
    let nextIndex = 0
    if (e.key === 'Home') {
      nextIndex = 0
    }
    else if (e.key === 'End') {
      nextIndex = primaryTabs.length - 1
    }
    else if (e.key === 'ArrowRight') {
      nextIndex = currentIndex === -1
        ? 0
        : (currentIndex + 1) % primaryTabs.length
    }
    else if (e.key === 'ArrowLeft') {
      nextIndex = currentIndex === -1
        ? primaryTabs.length - 1
        : (currentIndex - 1 + primaryTabs.length) % primaryTabs.length
    }

    const targetTab = primaryTabs[nextIndex]
    if (!targetTab)
      return

    targetTab.focus()
    setFw(targetTab.dataset.implToggle as FwKey)
  })

  copyImplBtn?.addEventListener('click', async () => {
    const content = getActiveContent()
    if (!content)
      return

    await navigator.clipboard.writeText(content)
      .then(() => showToast('Implementation copied!'))
      .catch(() => showToast('Failed to copy implementation.'))
  })

  syncSelectionState(currentFw)
  updateDisplay()

  return {
    updateIconName: (newName: string) => {
      currentName = newName
      updateDisplay()
    },
    setFramework: setFw,
    getCurrentFramework: () => currentFw,
  }
}
