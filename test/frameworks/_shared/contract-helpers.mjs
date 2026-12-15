import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect } from 'vitest'

export const WORKSPACE_ROOT = resolve(import.meta.dirname, '../../..')
export const ICONS_DIR = resolve(WORKSPACE_ROOT, 'icons')
const CORE_ICONS_JSON = resolve(WORKSPACE_ROOT, 'packages/core/exports/icons.json')

let cachedCoreIcons = null

function getCoreIconsMap() {
  if (!cachedCoreIcons) {
    cachedCoreIcons = JSON.parse(readFileSync(CORE_ICONS_JSON, 'utf8'))
  }
  return cachedCoreIcons
}

function assertElementNodesMatch(parentEl, expectedNodes) {
  expect(parentEl).not.toBeNull()
  const actualChildren = Array.from(parentEl.children)
  expect(actualChildren.length).toBe(expectedNodes.length)

  for (let i = 0; i < expectedNodes.length; i += 1) {
    const child = actualChildren[i]
    const expected = expectedNodes[i]
    const expectedAttrs = expected.attrs || {}

    expect(child.tagName.toLowerCase()).toBe(expected.tag.toLowerCase())

    const actualAttrNames = Array.from(child.attributes).map(attr => attr.name).sort()
    const expectedAttrNames = Object.keys(expectedAttrs).sort()
    expect(actualAttrNames).toEqual(expectedAttrNames)

    for (const [attrName, attrValue] of Object.entries(expectedAttrs)) {
      expect(child.getAttribute(attrName)).toBe(String(attrValue))
    }

    if (expected.children?.length) {
      assertElementNodesMatch(child, expected.children)
    }
    else {
      expect(child.children.length).toBe(0)
    }
  }
}

export function assertSvgChildrenMatchCore(svgEl, iconName) {
  const iconsMap = getCoreIconsMap()
  const iconEntry = iconsMap[iconName]
  expect(iconEntry).toBeDefined()
  assertElementNodesMatch(svgEl, iconEntry.nodes)
}

function toPascalCase(value) {
  return value
    .split('-')
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join('')
}

export function getSourceIconNames() {
  return readdirSync(ICONS_DIR)
    .filter(file => file.endsWith('.svg'))
    .map(file => file.slice(0, -4))
    .sort()
}

export function assertBarrelExports(packageDir, { iconExt, indexExt = iconExt }) {
  const names = getSourceIconNames()
  const indexJs = readFileSync(resolve(packageDir, `src/index.${indexExt}`), 'utf8')
  const indexDts = readFileSync(resolve(packageDir, 'src/index.d.ts'), 'utf8')

  for (const name of names) {
    const pascal = toPascalCase(name)
    const expectedLine = `export { default as ${pascal} } from './icons/${name}.${iconExt}'`
    expect(indexJs).toContain(expectedLine)
    expect(indexDts).toContain(expectedLine)
  }
}

export function assertRenderedSvg(svg, iconName, { extraClass = '' } = {}) {
  expect(svg).not.toBeNull()
  expect(svg.getAttribute('viewBox')).toBe('0 0 24 24')

  const cls = svg.getAttribute('class') || ''
  expect(cls).toContain(`i i-${iconName}`)
  if (extraClass) {
    expect(cls).toContain(extraClass)
  }

  expect(svg.hasAttribute('xmlns')).toBe(false)
  expect(svg.getAttribute('fill')).toBe('none')
  expect(svg.getAttribute('stroke-linecap')).toBe('round')
  expect(svg.getAttribute('stroke-linejoin')).toBe('round')
}

export function getIconPathData(iconName) {
  const iconEntry = getCoreIconsMap()[iconName]
  const pathNode = iconEntry?.nodes?.find(node => node.tag === 'path' && node.attrs?.d)
  expect(pathNode, `missing path data for icon "${iconName}" in core icons.json`).toBeDefined()
  return pathNode.attrs.d
}

export function assertTreeShakenDist(
  distDir,
  {
    expectedSnippets = [
      'alarm-clock',
      getIconPathData('alarm-clock'),
    ],
    forbiddenSnippets = [
      getIconPathData('youtube'),
      'alarm-snooze',
      'i-youtube',
      'i-hamlet',
    ],
  } = {},
) {
  const assetsDir = resolve(distDir, 'assets')
  const targetDir = existsSync(assetsDir)
    ? assetsDir
    : distDir
  const files = readdirSync(targetDir, { recursive: true })
    .filter(file => typeof file === 'string' && (file.endsWith('.js') || file.endsWith('.html')))

  expect(files.length).toBeGreaterThan(0)

  const combined = files
    .map(file => readFileSync(resolve(targetDir, file), 'utf8'))
    .join('\n')

  for (const snippet of expectedSnippets) {
    expect(combined).toContain(snippet)
  }
  for (const snippet of forbiddenSnippets) {
    expect(combined).not.toContain(snippet)
  }
}
