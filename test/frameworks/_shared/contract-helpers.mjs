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

export const SAMPLE_ICONS = [
  {
    name: 'arrow-right',
    pascal: 'ArrowRight',
    expectedTags: ['path'],
  },
  {
    name: 'alarm-clock',
    pascal: 'AlarmClock',
    expectedTags: ['circle', 'path'],
  },
  {
    name: 'mobile',
    pascal: 'Mobile',
    expectedTags: ['rect', 'path'],
  },
  {
    name: 'tag',
    pascal: 'Tag',
    expectedTags: ['path', 'circle'],
    expectedCircleFill: 'currentColor',
  },
  {
    name: 'hamlet',
    pascal: 'Hamlet',
    expectedTags: ['path'],
  },
]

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

  expect(names).toContain('hamlet')
}

export function assertRenderedSvg(svg, iconName, { minimal = false, extraClass = '' } = {}) {
  expect(svg).not.toBeNull()
  expect(svg.getAttribute('viewBox')).toBe('0 0 24 24')

  const cls = svg.getAttribute('class') || ''
  expect(cls).toContain(`i i-${iconName}`)
  if (extraClass) {
    expect(cls).toContain(extraClass)
  }

  if (minimal) {
    for (const attr of [
      'xmlns',
      'width',
      'height',
      'fill',
      'stroke',
      'stroke-width',
      'stroke-linecap',
      'stroke-linejoin',
    ]) {
      expect(svg.hasAttribute(attr)).toBe(false)
    }
  }
  else {
    expect(svg.getAttribute('xmlns')).toBe('http://www.w3.org/2000/svg')
    expect(svg.getAttribute('fill')).toBe('none')
    expect(svg.getAttribute('stroke-linecap')).toBe('round')
    expect(svg.getAttribute('stroke-linejoin')).toBe('round')
  }
}

export function assertTreeShakenDist(
  distDir,
  {
    expectedSnippets = ['alarm-clock', 'm1 4 3-3m16 0 3 3M12 7v5l3 3'],
    forbiddenSnippets = [
      '1.4 17q',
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
