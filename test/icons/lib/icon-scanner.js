import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { toPascalCase } from '../../../shared/icon-metadata-schema.js'
import { parseSvgPath } from '../../../shared/svg-path-parser.js'

export const WORKSPACE_ROOT = resolve(import.meta.dirname, '../../..')
export const ICONS_DIR = resolve(WORKSPACE_ROOT, 'icons')

export const ALLOWED_BORDER_RADII = new Set([
  '1',
  '2',
  '3',
  '4',
  '6',
  '8',
])
export const ALLOWED_TAGS = new Set([
  'path',
  'circle',
  'rect',
  'ellipse',
])
export const ALLOWED_ORTHO_ARROW_LENGTHS = new Set([5, 6, 10])
export const ALLOWED_DIAG_ARROW_LENGTHS = new Set([3, 4, 5, 7])

const NUMBER_RE = /[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi
const ATTR_RE = /([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g
const TOKEN_RE = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<\/([a-z_][\w:.-]*)\s*>|<([a-z_][\w:.-]*)((?:\s+[^\s=/>]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/gi

export function getDecimalPlaces(numStr) {
  if (numStr.includes('e') || numStr.includes('E')) {
    return 0
  }
  const dotIdx = numStr.indexOf('.')
  return dotIdx === -1
    ? 0
    : numStr.length - dotIdx - 1
}

export function extractNumbers(value) {
  return value.match(NUMBER_RE) ?? []
}

function parseAttributes(rawAttrs) {
  const attrs = {}
  ATTR_RE.lastIndex = 0
  let match = ATTR_RE.exec(rawAttrs)
  while (match) {
    attrs[match[1]] = match[2] ?? match[3] ?? ''
    match = ATTR_RE.exec(rawAttrs)
  }
  return attrs
}

function parseSvgXml(rawXml) {
  const roots = []
  const stack = []
  let svgInnerStart = -1
  let svgInnerEnd = -1

  TOKEN_RE.lastIndex = 0
  let match = TOKEN_RE.exec(rawXml)

  while (match) {
    const [full, closeTag, openTag, rawAttrs, selfClose] = match

    if (openTag) {
      const node = {
        tag: openTag,
        attrs: parseAttributes(rawAttrs || ''),
        children: [],
      }

      if (stack.length > 0) {
        stack[stack.length - 1].children.push(node)
      }
      else {
        roots.push(node)
        if (openTag === 'svg') {
          svgInnerStart = match.index + full.length
        }
      }

      if (!selfClose) {
        stack.push(node)
      }
      else if (openTag === 'svg' && stack.length === 0) {
        svgInnerEnd = svgInnerStart
      }
    }
    else if (closeTag) {
      const popped = stack.pop()
      if (!popped || popped.tag !== closeTag) {
        throw new Error(`Mismatched closing tag </${closeTag}>`)
      }
      if (closeTag === 'svg' && stack.length === 0) {
        svgInnerEnd = match.index
      }
    }

    match = TOKEN_RE.exec(rawXml)
  }

  if (stack.length > 0) {
    throw new Error(`Unclosed tag <${stack[stack.length - 1].tag}>`)
  }

  const svgs = roots.filter(node => node.tag === 'svg')
  const innerMarkup = svgInnerStart !== -1 && svgInnerEnd >= svgInnerStart
    ? rawXml.slice(svgInnerStart, svgInnerEnd)
    : ''

  return { svgs, innerMarkup }
}

function flattenElements(nodes, output = []) {
  for (const node of nodes) {
    output.push(node)
    if (node.children.length > 0) {
      flattenElements(node.children, output)
    }
  }
  return output
}

let cachedCollection = null

/**
 * Loads and parses all `.svg` and `.json` files in `icons/` once per test process.
 *
 * @returns {{ records: Array<object>, svgNames: Set<string>, jsonNames: Set<string>, otherFiles: string[], missingJson: string[], orphanJson: string[] }} Loaded icon collection and metadata sync state.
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
  const allNames = [
    ...new Set([
      ...svgNames,
      ...jsonNames,
    ]),
  ].sort()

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

      try {
        const { svgs, innerMarkup } = parseSvgXml(rawSvg)
        record.svgCount = svgs.length

        if (svgs.length === 1) {
          const svgEl = svgs[0]
          record.rootAttrs = svgEl.attrs
          record.innerMarkup = innerMarkup

          const elements = flattenElements(svgEl.children).map((el) => {
            const item = {
              tag: el.tag,
              attrs: el.attrs,
            }
            if (el.tag === 'path' && typeof item.attrs.d === 'string') {
              try {
                item.commands = parseSvgPath(item.attrs.d)
              }
              catch (err) {
                item.pathError = err.message
              }
            }
            return item
          })

          record.elements = elements
        }
      }
      catch (err) {
        record.svgCount = 0
        record.svgError = err.message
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
