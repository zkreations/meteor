import { Buffer } from 'node:buffer'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ICON_NAME_RE, toPascalCase } from '../../../shared/icon-metadata-schema.js'

const WORKSPACE_ROOT = path.resolve(fileURLToPath(new URL('../../..', import.meta.url)))
const SOURCE_ICONS_DIR = path.join(WORKSPACE_ROOT, 'icons')
const CORE_ICONS_DIR = path.join(WORKSPACE_ROOT, 'packages/core/icons')

export const SUPPORTED_GET_FORMATS = new Set([
  'svg',
  'minimal',
  'css-mask',
  'astro',
  'react',
  'preact',
  'vue',
  'solid',
  'svelte',
])

function normalizeText(value) {
  return String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
}

function scoreField(field, query, exactScore, prefixScore, containsScore) {
  if (!field)
    return 0
  if (field === query)
    return exactScore
  if (field.startsWith(query))
    return prefixScore
  if (field.includes(query))
    return containsScore
  return 0
}

function scoreList(list, query, exactScore, prefixScore, containsScore) {
  let best = 0
  for (const item of list) {
    const score = scoreField(item, query, exactScore, prefixScore, containsScore)
    if (score > best)
      best = score
  }
  return best
}

function scoreIcon(icon, query) {
  if (!query)
    return 1

  const nameScore = scoreField(icon.name, query, 1000, 750, 500)
  const titleScore = scoreField(icon.normalizedTitle, query, 900, 650, 420)
  const tagScore = scoreList(icon.normalizedTags, query, 280, 220, 160)
  const keywordScore = scoreList(icon.normalizedKeywords, query, 200, 150, 100)
  const categoryScore = scoreList(icon.normalizedCategories, query, 120, 90, 60)

  const total = nameScore + titleScore + tagScore + keywordScore + categoryScore
  if (total > 0)
    return total

  const terms = query.split(' ').filter(Boolean)
  if (terms.length > 1) {
    const haystack = [
      icon.name,
      icon.normalizedTitle,
      ...icon.normalizedTags,
      ...icon.normalizedKeywords,
      ...icon.normalizedCategories,
    ].join(' ')
    if (terms.every(term => haystack.includes(term)))
      return 40
  }

  return 0
}

function extractBody(svgMarkup) {
  const match = /<svg\b[^>]*>([\s\S]*?)<\/svg>/i.exec(svgMarkup)
  return match
    ? match[1].replace(/\s*\n\s*/g, '').trim()
    : ''
}

function svgToDataUri(svgMarkup) {
  const compact = svgMarkup
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/>\s+</g, '><')
    .replace(/%/g, '%25')
    .replace(/"/g, '\'')
    .replace(/#/g, '%23')
    .replace(/</g, '%3C')
    .replace(/>/g, '%3E')

  return `data:image/svg+xml,${compact}`
}

function formatCssMask(name, svgMarkup) {
  const body = extractBody(svgMarkup)
  const maskSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`
  const uri = svgToDataUri(maskSvg)

  return [
    `.icon-${name} {`,
    '  display: inline-block;',
    '  width: 24px;',
    '  height: 24px;',
    '  background-color: currentColor;',
    `  mask: url("${uri}") no-repeat center / contain;`,
    '}',
  ].join('\n')
}

function formatFrameworkSnippet(name, format) {
  const componentName = toPascalCase(name)
  if (format === 'vue') {
    return `import { ${componentName} } from '@meteor-icons/vue'\n\n<${componentName} size="24" />`
  }

  return `import { ${componentName} } from '@meteor-icons/${format}'\n\n<${componentName} size={24} />`
}

export function loadIconCatalog({
  iconsDir = SOURCE_ICONS_DIR,
  coreIconsDir = CORE_ICONS_DIR,
} = {}) {
  const files = fs.readdirSync(iconsDir)
    .filter(file => file.endsWith('.json'))
    .sort()

  const icons = []
  const byName = new Map()
  const categoryCounts = new Map()

  for (const file of files) {
    const iconName = file.slice(0, -5)
    if (!ICON_NAME_RE.test(iconName))
      continue

    const meta = JSON.parse(fs.readFileSync(path.join(iconsDir, file), 'utf8'))
    const entry = {
      name: meta.name,
      title: meta.title,
      categories: meta.categories ?? [],
      tags: meta.tags ?? [],
      keywords: meta.keywords ?? [],
      normalizedTitle: normalizeText(meta.title),
      normalizedCategories: (meta.categories ?? []).map(normalizeText).filter(Boolean),
      normalizedTags: (meta.tags ?? []).map(normalizeText).filter(Boolean),
      normalizedKeywords: (meta.keywords ?? []).map(normalizeText).filter(Boolean),
    }

    icons.push(entry)
    byName.set(entry.name, entry)

    for (const category of entry.categories) {
      categoryCounts.set(category, (categoryCounts.get(category) ?? 0) + 1)
    }
  }

  const readSvg = (name) => {
    if (!ICON_NAME_RE.test(name)) {
      throw new Error(`Invalid icon name "${name}"`)
    }
    if (!byName.has(name)) {
      throw new Error(`Unknown icon "${name}"`)
    }

    const corePath = path.join(coreIconsDir, `${name}.svg`)
    const sourcePath = path.join(iconsDir, `${name}.svg`)
    const svgPath = fs.existsSync(corePath)
      ? corePath
      : sourcePath

    return fs.readFileSync(svgPath, 'utf8').trim()
  }

  const searchIcons = ({ query = '', category, limit = 10 } = {}) => {
    const normalizedQuery = normalizeText(query)
    const normalizedCategory = category
      ? normalizeText(category)
      : ''
    const resolvedLimit = Math.max(1, Math.min(50, Number.isFinite(Number(limit))
      ? Math.trunc(Number(limit))
      : 10))

    const pool = normalizedCategory
      ? icons.filter(icon => icon.normalizedCategories.includes(normalizedCategory))
      : icons

    const scored = pool
      .map(icon => ({
        icon,
        score: scoreIcon(icon, normalizedQuery),
      }))
      .filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score || a.icon.name.localeCompare(b.icon.name))

    return {
      totalMatches: scored.length,
      icons: scored.slice(0, resolvedLimit).map(({ icon }) => ({
        name: icon.name,
        title: icon.title,
        categories: icon.categories,
        tags: icon.tags,
        keywords: icon.keywords,
      })),
    }
  }

  const getIcon = ({ name, format = 'svg' } = {}) => {
    if (typeof name !== 'string' || !ICON_NAME_RE.test(name)) {
      throw new Error(`Invalid icon name "${String(name)}"`)
    }
    if (!byName.has(name)) {
      throw new Error(`Unknown icon "${name}"`)
    }
    if (typeof format !== 'string' || !SUPPORTED_GET_FORMATS.has(format)) {
      throw new Error(`Unsupported format "${String(format)}". Supported: ${Array.from(SUPPORTED_GET_FORMATS).join(', ')}`)
    }

    const meta = byName.get(name)
    const svg = readSvg(name)
    const body = extractBody(svg)

    let output = svg
    if (format === 'minimal') {
      output = `<svg viewBox="0 0 24 24" class="i i-${name}">${body}</svg>`
    }
    else if (format === 'css-mask') {
      output = formatCssMask(name, svg)
    }
    else if (format !== 'svg') {
      output = formatFrameworkSnippet(name, format)
    }

    return {
      name: meta.name,
      title: meta.title,
      categories: meta.categories,
      tags: meta.tags,
      keywords: meta.keywords,
      format,
      bytes: Buffer.byteLength(svg, 'utf8'),
      output,
    }
  }

  const listCategories = () => {
    const categories = Array.from(categoryCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name))

    return {
      totalIcons: icons.length,
      totalCategories: categories.length,
      categories,
    }
  }

  return {
    searchIcons,
    getIcon,
    listCategories,
  }
}
