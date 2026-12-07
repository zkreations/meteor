/// <reference types="@figma/plugin-typings" />

import { CATALOG, CATEGORIES } from './generated/icons-catalog.js'
import { buildIconSvg } from './svg-builder.js'

interface InsertMessage {
  type: 'insert-icon'
  name: string
  size: number
  strokeWidth: number
  color: string
}

interface CopyNotifyMessage {
  type: 'notify'
  message: string
}

type PluginMessage = InsertMessage | CopyNotifyMessage

function getInsertPosition(): { x: number, y: number } {
  const selection = figma.currentPage.selection
  if (selection.length > 0) {
    const first = selection[0]
    return {
      x: first.x + first.width + 16,
      y: first.y,
    }
  }
  return figma.viewport.center
}

function insertEditableIcon(msg: InsertMessage): void {
  const entry = CATALOG.find(item => item.name === msg.name)
  if (!entry) {
    figma.notify(`Icon "${msg.name}" not found`, { error: true })
    return
  }

  const svg = buildIconSvg(entry.nodes, {
    size: msg.size,
    strokeWidth: msg.strokeWidth,
    color: msg.color,
  })

  const frame = figma.createNodeFromSvg(svg)
  frame.name = `meteor-icons/${entry.name}`
  frame.fills = []

  const pos = getInsertPosition()
  frame.x = Math.round(pos.x - frame.width / 2)
  frame.y = Math.round(pos.y - frame.height / 2)

  figma.currentPage.appendChild(frame)
  figma.currentPage.selection = [frame]
  figma.viewport.scrollAndZoomIntoView([frame])
  figma.notify(`Inserted ${entry.name}`)
}

async function buildCommunityLibrary(): Promise<void> {
  const PAGE_NAME = 'Meteor Icons'
  let libraryPage = figma.root.children.find(
    page => page.type === 'PAGE' && page.name === PAGE_NAME,
  ) as PageNode | undefined

  if (!libraryPage) {
    libraryPage = figma.createPage()
    libraryPage.name = PAGE_NAME
  }

  await figma.setCurrentPageAsync(libraryPage)

  for (const child of [...libraryPage.children]) {
    child.remove()
  }

  const COLUMNS = 12
  const CELL = 24
  const GAP = 24
  const PADDING = 32
  let sectionY = 0

  const groups = new Map<string, typeof CATALOG>()
  for (const category of CATEGORIES) {
    groups.set(category, [])
  }
  groups.set('uncategorized', [])

  for (const entry of CATALOG) {
    const primary = entry.categories[0] || 'uncategorized'
    const bucket = groups.get(primary)
    if (bucket) {
      bucket.push(entry)
    }
  }

  let createdCount = 0

  for (const [category, items] of groups.entries()) {
    if (items.length === 0)
      continue

    const sectionFrame = figma.createFrame()
    sectionFrame.name = category
    sectionFrame.fills = []
    sectionFrame.x = 0
    sectionFrame.y = sectionY

    const rows = Math.ceil(items.length / COLUMNS)
    const cols = Math.min(items.length, COLUMNS)
    sectionFrame.resize(
      PADDING * 2 + cols * CELL + Math.max(0, cols - 1) * GAP,
      PADDING * 2 + rows * CELL + Math.max(0, rows - 1) * GAP,
    )

    items.forEach((entry, index) => {
      const col = index % COLUMNS
      const row = Math.floor(index / COLUMNS)

      const svg = buildIconSvg(entry.nodes, {
        size: CELL,
        strokeWidth: 2,
        color: '#000000',
      })
      const svgFrame = figma.createNodeFromSvg(svg)

      const component = figma.createComponent()
      component.name = `meteor-icons/${entry.name}`
      component.description = [
        entry.title,
        entry.categories.length
          ? `Categories: ${entry.categories.join(', ')}`
          : '',
        entry.tags.length
          ? `Tags: ${entry.tags.join(', ')}`
          : '',
      ].filter(Boolean).join('\n')
      component.resizeWithoutConstraints(CELL, CELL)
      component.x = PADDING + col * (CELL + GAP)
      component.y = PADDING + row * (CELL + GAP)

      for (const child of [...svgFrame.children]) {
        component.appendChild(child)
      }
      svgFrame.remove()

      sectionFrame.appendChild(component)
      createdCount += 1
    })

    libraryPage.appendChild(sectionFrame)
    sectionY += sectionFrame.height + 64
  }

  figma.notify(`Built Community Library (${createdCount} components)`)
  figma.closePlugin()
}

if (figma.command === 'build-library') {
  void buildCommunityLibrary()
}
else {
  figma.showUI(__html__, {
    width: 360,
    height: 520,
    themeColors: true,
  })

  figma.ui.onmessage = (msg: PluginMessage) => {
    if (msg.type === 'insert-icon') {
      insertEditableIcon(msg)
      return
    }

    if (msg.type === 'notify') {
      figma.notify(msg.message)
    }
  }
}
