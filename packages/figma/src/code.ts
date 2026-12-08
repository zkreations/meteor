/// <reference types="@figma/plugin-typings" />

import { CATALOG, CATEGORIES } from './generated/icons-catalog.js'
import { PLUGIN_META, SVG_DEFAULTS } from './generated/plugin-config.js'
import { applyMatchedStyle, extractSelectionStyle, resolveContainerContrastColor } from './style-matcher.js'
import { buildIconSvg } from './svg-builder.js'

interface InsertMessage {
  type: 'insert-icon'
  name: string
  size: number
  strokeWidth: number
  matchSelection?: boolean
  flatten?: boolean
  lockLayers?: boolean
}

interface ResizeMessage {
  type: 'resize'
  width: number
  height: number
}

type PluginMessage = InsertMessage | ResizeMessage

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

  const selectedNode = figma.currentPage.selection[0]
  const autoColor = resolveContainerContrastColor(selectedNode)

  const svg = buildIconSvg(entry.nodes, {
    size: msg.size,
    strokeWidth: msg.strokeWidth,
    color: autoColor,
  })

  const frame = figma.createNodeFromSvg(svg)
  frame.name = `${PLUGIN_META.iconPrefix}/${entry.name}`
  frame.fills = []

  if (msg.flatten && frame.children.length > 0) {
    figma.flatten([...frame.children], frame)
  }

  if (msg.matchSelection && selectedNode) {
    const style = extractSelectionStyle(selectedNode)
    applyMatchedStyle(frame, style)
  }

  if (msg.lockLayers) {
    for (const child of frame.children) {
      child.locked = true
    }
  }

  const pos = getInsertPosition()
  frame.x = Math.round(pos.x - frame.width / 2)
  frame.y = Math.round(pos.y - frame.height / 2)

  figma.currentPage.appendChild(frame)
  figma.currentPage.selection = [frame]
  figma.viewport.scrollAndZoomIntoView([frame])
  figma.notify(`Inserted ${entry.name}`)
}

async function buildCommunityLibrary(): Promise<void> {
  const PAGE_NAME = PLUGIN_META.name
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
  const CELL = SVG_DEFAULTS.size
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
        strokeWidth: SVG_DEFAULTS.strokeWidth,
        color: '#000000',
      })
      const svgFrame = figma.createNodeFromSvg(svg)

      const component = figma.createComponent()
      component.name = `${PLUGIN_META.iconPrefix}/${entry.name}`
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
    height: 500,
    themeColors: true,
  })

  figma.ui.onmessage = (msg: PluginMessage) => {
    if (msg.type === 'insert-icon') {
      insertEditableIcon(msg)
      return
    }

    if (msg.type === 'resize') {
      const width = Math.min(960, Math.max(280, Math.round(msg.width)))
      const height = Math.min(960, Math.max(320, Math.round(msg.height)))
      figma.ui.resize(width, height)
    }
  }
}
