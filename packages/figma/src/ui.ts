import { CATALOG, CATEGORIES } from './generated/icons-catalog.js'
import { buildIconSvg, filterIcons, sanitizeHexColor } from './svg-builder.js'

const searchInput = document.getElementById('search') as HTMLInputElement
const categorySelect = document.getElementById('category') as HTMLSelectElement
const sizeInput = document.getElementById('size') as HTMLInputElement
const strokeInput = document.getElementById('stroke-width') as HTMLInputElement
const colorInput = document.getElementById('color') as HTMLInputElement
const sizeValue = document.getElementById('size-value') as HTMLElement
const strokeValue = document.getElementById('stroke-value') as HTMLElement
const countLabel = document.getElementById('result-count') as HTMLElement
const grid = document.getElementById('icon-grid') as HTMLElement

const svgParser = new DOMParser()

for (const category of CATEGORIES) {
  const option = document.createElement('option')
  option.value = category
  option.textContent = category
  categorySelect.appendChild(option)
}

function getState() {
  return {
    query: searchInput.value,
    category: categorySelect.value,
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
  strokeValue.textContent = String(state.strokeWidth)

  const matches = filterIcons(CATALOG, {
    query: state.query,
    category: state.category,
  })

  countLabel.textContent = `${matches.length} / ${CATALOG.length} icons`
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
categorySelect.addEventListener('change', render)
sizeInput.addEventListener('input', render)
strokeInput.addEventListener('input', render)
colorInput.addEventListener('input', render)

render()
