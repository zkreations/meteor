import { CATALOG, CATEGORIES } from './generated/icons-catalog.js'
import { buildIconSvg, filterIcons, sanitizeHexColor } from './svg-builder.js'

const searchInput = document.getElementById('search') as HTMLInputElement
const categoryTrigger = document.getElementById('category-trigger') as HTMLButtonElement
const categoryLabel = document.getElementById('category-label') as HTMLElement
const categoryDropdown = document.getElementById('category-dropdown') as HTMLElement
const categoryList = document.getElementById('category-list') as HTMLElement

const settingsTrigger = document.getElementById('settings-trigger') as HTMLButtonElement
const settingsDropdown = document.getElementById('settings-dropdown') as HTMLElement
const resetBtn = document.getElementById('reset-settings') as HTMLButtonElement

const sizeInput = document.getElementById('size') as HTMLInputElement
const strokeInput = document.getElementById('stroke-width') as HTMLInputElement
const colorInput = document.getElementById('color') as HTMLInputElement
const colorValue = document.getElementById('color-value') as HTMLElement
const sizeValue = document.getElementById('size-value') as HTMLElement
const strokeValue = document.getElementById('stroke-value') as HTMLElement
const specPill = document.getElementById('spec-pill') as HTMLElement
const grid = document.getElementById('icon-grid') as HTMLElement

const svgParser = new DOMParser()
let activeCategory = 'all'

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

function buildCategoryCounts(): Map<string, number> {
  const counts = new Map<string, number>()
  for (const entry of CATALOG) {
    for (const category of entry.categories) {
      counts.set(category, (counts.get(category) ?? 0) + 1)
    }
  }
  return counts
}

function renderCategories(): void {
  const counts = buildCategoryCounts()
  categoryList.replaceChildren()

  const addOption = (value: string, label: string, count: number) => {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = value === activeCategory
      ? 'dropdown-item dropdown-item-active'
      : 'dropdown-item'
    btn.setAttribute('aria-current', String(value === activeCategory))

    const nameSpan = document.createElement('span')
    nameSpan.textContent = label
    const countSpan = document.createElement('span')
    countSpan.className = 'dropdown-count'
    countSpan.textContent = String(count)

    btn.appendChild(nameSpan)
    btn.appendChild(countSpan)
    btn.addEventListener('click', () => {
      activeCategory = value
      categoryLabel.textContent = label
      closeDropdowns()
      renderCategories()
      render()
    })
    categoryList.appendChild(btn)
  }

  addOption('all', 'All', CATALOG.length)
  for (const category of CATEGORIES) {
    addOption(category, capitalize(category), counts.get(category) ?? 0)
  }
}

function closeDropdowns(): void {
  categoryDropdown.hidden = true
  settingsDropdown.hidden = true
  categoryTrigger.setAttribute('aria-expanded', 'false')
  settingsTrigger.setAttribute('aria-expanded', 'false')
}

categoryTrigger.addEventListener('click', (event) => {
  event.stopPropagation()
  const willOpen = categoryDropdown.hidden
  closeDropdowns()
  categoryDropdown.hidden = !willOpen
  categoryTrigger.setAttribute('aria-expanded', String(willOpen))
})

settingsTrigger.addEventListener('click', (event) => {
  event.stopPropagation()
  const willOpen = settingsDropdown.hidden
  closeDropdowns()
  settingsDropdown.hidden = !willOpen
  settingsTrigger.setAttribute('aria-expanded', String(willOpen))
})

settingsDropdown.addEventListener('click', (event) => {
  event.stopPropagation()
})

document.addEventListener('click', closeDropdowns)
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    closeDropdowns()
  }
})

resetBtn.addEventListener('click', () => {
  sizeInput.value = '24'
  strokeInput.value = '2'
  colorInput.value = '#000000'
  render()
})

function getState() {
  return {
    query: searchInput.value,
    category: activeCategory,
    size: Number(sizeInput.value) || 24,
    strokeWidth: Number(strokeInput.value) || 2,
    color: sanitizeHexColor(colorInput.value),
  }
}

function createPreviewSvg(nodes: typeof CATALOG[number]['nodes'], strokeWidth: number): Element {
  const markup = buildIconSvg(nodes, {
    size: 22,
    strokeWidth,
    color: '#000000',
  }).replace('stroke="#000000"', 'stroke="currentColor"')

  const doc = svgParser.parseFromString(markup, 'image/svg+xml')
  return document.importNode(doc.documentElement, true)
}

function render(): void {
  const state = getState()
  sizeValue.textContent = `${state.size}px`
  strokeValue.textContent = `${state.strokeWidth}px`
  colorValue.textContent = state.color

  const matches = filterIcons(CATALOG, {
    query: state.query,
    category: state.category,
  })

  specPill.textContent = `${matches.length} · ${state.size}px`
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
    const card = document.createElement('div')
    card.className = 'icon-card'

    const tile = document.createElement('button')
    tile.type = 'button'
    tile.className = 'icon-tile'
    tile.title = `Insert ${entry.name}`
    tile.setAttribute('aria-label', `Insert ${entry.name}`)
    tile.appendChild(createPreviewSvg(entry.nodes, state.strokeWidth))

    const label = document.createElement('span')
    label.className = 'icon-label'
    label.textContent = entry.name
    tile.appendChild(label)

    tile.addEventListener('click', () => {
      const current = getState()
      parent.postMessage(
        {
          pluginMessage: {
            type: 'insert-icon',
            name: entry.name,
            size: current.size,
            strokeWidth: current.strokeWidth,
            color: current.color,
          },
        },
        '*',
      )
    })

    const copyBtn = document.createElement('button')
    copyBtn.type = 'button'
    copyBtn.className = 'copy-btn'
    copyBtn.textContent = 'SVG'
    copyBtn.title = `Copy ${entry.name} SVG`
    copyBtn.setAttribute('aria-label', `Copy ${entry.name} SVG`)
    copyBtn.addEventListener('click', async (event) => {
      event.stopPropagation()
      const current = getState()
      const svg = buildIconSvg(entry.nodes, {
        size: current.size,
        strokeWidth: current.strokeWidth,
        color: current.color,
      })
      try {
        await navigator.clipboard.writeText(svg)
        parent.postMessage({
          pluginMessage: { type: 'notify', message: `Copied ${entry.name} SVG` },
        }, '*')
      }
      catch {
        parent.postMessage({
          pluginMessage: { type: 'notify', message: 'Clipboard unavailable' },
        }, '*')
      }
    })

    card.appendChild(tile)
    card.appendChild(copyBtn)
    fragment.appendChild(card)
  }

  grid.appendChild(fragment)
}

searchInput.addEventListener('input', render)
sizeInput.addEventListener('input', render)
strokeInput.addEventListener('input', render)
colorInput.addEventListener('input', render)

renderCategories()
render()
