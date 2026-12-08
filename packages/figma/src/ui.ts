import { CATALOG, CATEGORIES } from './generated/icons-catalog.js'
import { SVG_DEFAULTS } from './generated/plugin-config.js'
import { buildIconSvg, filterIcons } from './svg-builder.js'

const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="tab"]'))
const panels = Array.from(document.querySelectorAll<HTMLElement>('[role="tabpanel"]'))

const searchInput = document.getElementById('search') as HTMLInputElement
const categoryTrigger = document.getElementById('category-trigger') as HTMLButtonElement
const categoryLabel = document.getElementById('category-label') as HTMLElement
const categoryMenu = document.getElementById('category-menu') as HTMLElement

const sizeInput = document.getElementById('size') as HTMLInputElement
const strokeInput = document.getElementById('stroke-width') as HTMLInputElement
const matchSelectionInput = document.getElementById('opt-match-selection') as HTMLInputElement
const flattenInput = document.getElementById('opt-flatten') as HTMLInputElement
const lockInput = document.getElementById('opt-lock') as HTMLInputElement
const infoButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-info-toggle]'))
const resetBtn = document.getElementById('reset-settings') as HTMLButtonElement

const countLabel = document.getElementById('result-count') as HTMLElement
const resizeHandle = document.getElementById('resize-handle') as HTMLElement
const grid = document.getElementById('icon-grid') as HTMLElement

const SVG_NS = SVG_DEFAULTS.xmlns
const svgParser = new DOMParser()

let activeCategory = 'all'

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

function createCheckSvg(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('class', 'menu-check')
  svg.setAttribute('viewBox', '0 0 12 12')
  svg.setAttribute('fill', SVG_DEFAULTS.fill)
  svg.setAttribute('stroke', 'currentColor')
  svg.setAttribute('stroke-width', '1.5')
  svg.setAttribute('stroke-linecap', SVG_DEFAULTS.strokeLinecap)
  svg.setAttribute('stroke-linejoin', SVG_DEFAULTS.strokeLinejoin)
  svg.setAttribute('aria-hidden', 'true')

  const path = document.createElementNS(SVG_NS, 'path')
  path.setAttribute('d', 'M2.5 6.2 5 8.5 9.5 3.5')
  svg.appendChild(path)
  return svg
}

function renderCategoryMenu(): void {
  const counts = new Map<string, number>()
  for (const entry of CATALOG) {
    for (const category of entry.categories) {
      counts.set(category, (counts.get(category) ?? 0) + 1)
    }
  }

  categoryMenu.replaceChildren()

  const addOption = (value: string, label: string, count: number) => {
    const selected = value === activeCategory
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'menu-item'
    btn.setAttribute('role', 'option')
    btn.setAttribute('aria-selected', String(selected))
    btn.dataset.value = value

    const nameSpan = document.createElement('span')
    nameSpan.className = 'menu-name'
    nameSpan.textContent = label

    const countSpan = document.createElement('span')
    countSpan.className = 'menu-count'
    countSpan.textContent = String(count)

    btn.appendChild(createCheckSvg())
    btn.appendChild(nameSpan)
    btn.appendChild(countSpan)

    btn.addEventListener('click', () => {
      activeCategory = value
      categoryLabel.textContent = label
      closeCategoryMenu(true)
      renderCategoryMenu()
      render()
    })

    categoryMenu.appendChild(btn)
  }

  addOption('all', 'All categories', CATALOG.length)
  for (const category of CATEGORIES) {
    addOption(category, capitalize(category), counts.get(category) ?? 0)
  }
}

function openCategoryMenu(): void {
  categoryMenu.hidden = false
  categoryTrigger.setAttribute('aria-expanded', 'true')
  const selected = categoryMenu.querySelector<HTMLButtonElement>('[aria-selected="true"]')
  selected?.focus()
}

function closeCategoryMenu(restoreFocus = false): void {
  if (categoryMenu.hidden)
    return
  categoryMenu.hidden = true
  categoryTrigger.setAttribute('aria-expanded', 'false')
  if (restoreFocus) {
    categoryTrigger.focus()
  }
}

categoryTrigger.addEventListener('click', (event) => {
  event.stopPropagation()
  if (categoryMenu.hidden) {
    openCategoryMenu()
  }
  else {
    closeCategoryMenu()
  }
})

categoryMenu.addEventListener('keydown', (event) => {
  const options = Array.from(categoryMenu.querySelectorAll<HTMLButtonElement>('[role="option"]'))
  if (options.length === 0)
    return

  const currentIndex = options.indexOf(document.activeElement as HTMLButtonElement)

  if (event.key === 'ArrowDown') {
    event.preventDefault()
    options[(currentIndex + 1) % options.length].focus()
  }
  else if (event.key === 'ArrowUp') {
    event.preventDefault()
    options[(currentIndex - 1 + options.length) % options.length].focus()
  }
  else if (event.key === 'Escape') {
    event.preventDefault()
    closeCategoryMenu(true)
  }
})

document.addEventListener('click', (event) => {
  if (!categoryMenu.hidden && !categoryMenu.contains(event.target as Node)) {
    closeCategoryMenu()
  }
})

function closeOptionHints(): void {
  for (const btn of infoButtons) {
    const tipId = btn.dataset.infoToggle
    const tip = tipId
      ? document.getElementById(tipId)
      : null
    btn.setAttribute('aria-expanded', 'false')
    if (tip) {
      tip.hidden = true
    }
  }
}

for (const btn of infoButtons) {
  btn.addEventListener('click', () => {
    const tipId = btn.dataset.infoToggle
    const tip = tipId
      ? document.getElementById(tipId)
      : null
    if (!tip)
      return

    const willOpen = tip.hidden
    closeOptionHints()
    tip.hidden = !willOpen
    btn.setAttribute('aria-expanded', String(willOpen))
  })
}

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    if (!categoryMenu.hidden) {
      closeCategoryMenu(true)
    }
    closeOptionHints()
  }
})

function activateTab(selectedTab: HTMLButtonElement): void {
  closeCategoryMenu()
  closeOptionHints()
  const targetId = selectedTab.getAttribute('aria-controls')
  for (const tab of tabs) {
    tab.setAttribute('aria-selected', String(tab === selectedTab))
  }
  for (const panel of panels) {
    panel.hidden = panel.id !== targetId
  }
}

for (const tab of tabs) {
  tab.addEventListener('click', () => activateTab(tab))
}

function getState() {
  const size = Number(sizeInput.value)
  const strokeWidth = Number(strokeInput.value)

  return {
    query: searchInput.value,
    category: activeCategory,
    size: Number.isFinite(size) && size >= 8
      ? size
      : SVG_DEFAULTS.size,
    strokeWidth: Number.isFinite(strokeWidth) && strokeWidth >= 0.5
      ? strokeWidth
      : SVG_DEFAULTS.strokeWidth,
    matchSelection: matchSelectionInput.checked,
    flatten: flattenInput.checked,
    lockLayers: lockInput.checked,
  }
}

function createPreviewSvg(nodes: typeof CATALOG[number]['nodes'], strokeWidth: number): Element {
  const markup = buildIconSvg(nodes, {
    size: SVG_DEFAULTS.size,
    strokeWidth,
    color: '#000000',
  }).replace('stroke="#000000"', 'stroke="currentColor"')

  const doc = svgParser.parseFromString(markup, 'image/svg+xml')
  return document.importNode(doc.documentElement, true)
}

function render(): void {
  const state = getState()

  const matches = filterIcons(CATALOG, {
    query: state.query,
    category: state.category,
  })

  countLabel.textContent = matches.length === CATALOG.length
    ? `${CATALOG.length} icons`
    : `${matches.length} / ${CATALOG.length}`

  grid.replaceChildren()

  if (matches.length === 0) {
    const empty = document.createElement('div')
    empty.className = 'empty-state'
    empty.textContent = 'No icons match your search.'
    grid.appendChild(empty)
    return
  }

  const fragment = document.createDocumentFragment()

  for (const entry of matches) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'icon-btn'
    btn.title = entry.name
    btn.setAttribute('aria-label', `Insert ${entry.name}`)
    btn.appendChild(createPreviewSvg(entry.nodes, state.strokeWidth))

    btn.addEventListener('click', () => {
      const current = getState()
      parent.postMessage(
        {
          pluginMessage: {
            type: 'insert-icon',
            name: entry.name,
            size: current.size,
            strokeWidth: current.strokeWidth,
            matchSelection: current.matchSelection,
            flatten: current.flatten,
            lockLayers: current.lockLayers,
          },
        },
        '*',
      )
    })

    fragment.appendChild(btn)
  }

  grid.appendChild(fragment)
}

resetBtn.addEventListener('click', () => {
  sizeInput.value = String(SVG_DEFAULTS.size)
  strokeInput.value = String(SVG_DEFAULTS.strokeWidth)
  matchSelectionInput.checked = false
  flattenInput.checked = false
  lockInput.checked = false
  closeOptionHints()
  render()
})

searchInput.addEventListener('input', render)
sizeInput.addEventListener('input', render)
strokeInput.addEventListener('input', render)

let isResizing = false

resizeHandle.addEventListener('pointerdown', (event) => {
  isResizing = true
  resizeHandle.setPointerCapture(event.pointerId)
})

resizeHandle.addEventListener('pointermove', (event) => {
  if (!isResizing)
    return

  parent.postMessage(
    {
      pluginMessage: {
        type: 'resize',
        width: event.clientX + 6,
        height: event.clientY + 6,
      },
    },
    '*',
  )
})

resizeHandle.addEventListener('pointerup', (event) => {
  if (!isResizing)
    return
  isResizing = false
  resizeHandle.releasePointerCapture(event.pointerId)
})

renderCategoryMenu()
render()
