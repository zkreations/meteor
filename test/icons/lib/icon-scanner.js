import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import * as cheerio from 'cheerio'
import { toPascalCase } from '../../../build/core/framework-utils.js'
import { parseSvgPath } from '../../../build/core/svg-path-parser.js'

export const WORKSPACE_ROOT = resolve(import.meta.dirname, '../../..')
export const ICONS_DIR = resolve(WORKSPACE_ROOT, 'icons')

export const ALLOWED_BORDER_RADII = new Set(['1', '2', '3', '4', '6', '8'])
export const ALLOWED_TAGS = new Set(['path', 'circle', 'rect'])
export const ALLOWED_ORTHO_ARROW_LENGTHS = new Set([5, 6, 10])
export const ALLOWED_DIAG_ARROW_LENGTHS = new Set([3, 4, 5, 7])

const NUMBER_RE = /[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi

export function getDecimalPlaces(numStr) {
  if (numStr.includes('e') || numStr.includes('E')) {
    return 0
  }
  const dotIdx = numStr.indexOf('.')
  return dotIdx === -1 ? 0 : numStr.length - dotIdx - 1
}

export function extractNumbers(value) {
  return value.match(NUMBER_RE) ?? []
}

let cachedCollection = null

/**
 * Loads and parses all `.svg` and `.json` files in `icons/` once per test process.
 */
export function loadIconCollection() {
  if (cachedCollection) {
    return cachedCollection
  }

  const entries = readdirSync(ICONS_DIR, { withFileTypes: true })
  const svgFiles = entries.filter(e => e.isFile() && e.name.endsWith('.svg')).map(e => e.name).sort()
  const jsonFiles = entries.filter(e => e.isFile() && e.name.endsWith('.json')).map(e => e.name).sort()
  const otherFiles = entries
    .filter(e => !e.isFile() || (!e.name.endsWith('.svg') && !e.name.endsWith('.json')))
    .map(e => e.name)
    .sort()

  const svgNames = new Set(svgFiles.map(f => f.slice(0, -4)))
  const jsonNames = new Set(jsonFiles.map(f => f.slice(0, -5)))
  const allNames = [...new Set([...svgNames, ...jsonNames])].sort()

  const records = allNames.map((name) => {
    const hasSvg = svgNames.has(name)
    const hasJson = jsonNames.has(name)
    const svgPath = resolve(ICONS_DIR, `${name}.svg`)
    const jsonPath = resolve(ICONS_DIR, `${name}.json`)

    const record = {
      name,
      pascalName: toPascalCase(name),
      hasSvg,
      hasJson,
      svgPath,
      jsonPath,
    }

    if (hasJson) {
      const rawJson = readFileSync(jsonPath, 'utf8')
      try {
        record.meta = JSON.parse(rawJson)
      }
      catch (err) {
        record.jsonError = err.message
      }
    }

    if (hasSvg) {
      const rawSvg = readFileSync(svgPath, 'utf8')
      record.rawSvg = rawSvg
      const $ = cheerio.load(rawSvg, { xmlMode: true })
      const $svgs = $('svg')
      record.svgCount = $svgs.length

      if ($svgs.length === 1) {
        const svgEl = $svgs.get(0)
        record.rootAttrs = svgEl.attribs || {}
        record.innerMarkup = $svgs.html() || ''

        const elements = []
        $svgs.find('*').each((_, el) => {
          if (el.type !== 'tag') {
            return
          }
          const item = {
            tag: el.tagName,
            attrs: el.attribs || {},
          }
          if (el.tagName === 'path' && typeof item.attrs.d === 'string') {
            try {
              item.commands = parseSvgPath(item.attrs.d)
            }
            catch (err) {
              item.pathError = err.message
            }
          }
          elements.push(item)
        })
        record.elements = elements
      }
    }

    return record
  })

  cachedCollection = {
    records,
    svgNames,
    jsonNames,
    otherFiles,
    missingJson: [...svgNames].filter(n => !jsonNames.has(n)).sort(),
    orphanJson: [...jsonNames].filter(n => !svgNames.has(n)).sort(),
  }

  return cachedCollection
}
