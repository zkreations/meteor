import { describe, expect, it } from 'vitest'
import { normalizeSvgContent } from '../../build/core/icons-pipeline.js'
import config from '../../build/icons.config.js'
import svgoConfig from '../../build/svgo.config.js'
import { ALLOWED_TAGS, loadIconCollection } from './lib/icon-scanner.js'

const KEBAB_CASE_RE = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/
const JS_IDENTIFIER_RE = /^[A-Z][A-Za-z0-9]*$/
const EXPECTED_META_KEYS = [
  'categories',
  'keywords',
  'name',
  'tags',
  'title',
]
const FORBIDDEN_ATTRS = ['id', 'style', 'transform']

describe('icon structural integrity', () => {
  const collection = loadIconCollection()

  it('maintains a strict 1:1 sync between .svg and .json files with no extra files', () => {
    expect(collection.otherFiles).toEqual([])
    expect(collection.missingJson).toEqual([])
    expect(collection.orphanJson).toEqual([])
    expect(collection.records.length).toBeGreaterThan(400)
  })

  it('preserves hamlet.svg and hamlet.json after @meteor-icons/hamlet removal', () => {
    expect(collection.svgNames.has('hamlet')).toBe(true)
    expect(collection.jsonNames.has('hamlet')).toBe(true)
  })

  it('uses valid kebab-case filenames and collision-free PascalCase JS identifiers', () => {
    const seenPascal = new Map()
    const invalidNames = []
    const collisions = []

    for (const { name, pascalName } of collection.records) {
      if (!KEBAB_CASE_RE.test(name) || !JS_IDENTIFIER_RE.test(pascalName)) {
        invalidNames.push({ name, pascalName })
      }
      if (seenPascal.has(pascalName)) {
        collisions.push([
          seenPascal.get(pascalName),
          name,
          pascalName,
        ])
      }
      seenPascal.set(pascalName, name)
    }

    expect(invalidNames).toEqual([])
    expect(collisions).toEqual([])
  })

  it('validates JSON metadata schema and non-empty fields for every icon', () => {
    const errors = []

    for (const rec of collection.records) {
      if (rec.jsonError) {
        errors.push({ icon: rec.name, error: rec.jsonError })
        continue
      }

      const meta = rec.meta
      const keys = Object.keys(meta).sort()
      if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_META_KEYS)) {
        errors.push({ icon: rec.name, error: `Unexpected keys: ${keys.join(',')}` })
        continue
      }

      if (meta.name !== rec.name) {
        errors.push({ icon: rec.name, error: `meta.name "${meta.name}" !== "${rec.name}"` })
      }

      if (typeof meta.title !== 'string' || meta.title.trim().length === 0) {
        errors.push({ icon: rec.name, error: 'Empty title' })
      }

      for (const field of ['categories', 'tags', 'keywords']) {
        const list = meta[field]
        if (!Array.isArray(list) || list.length === 0) {
          errors.push({ icon: rec.name, error: `Empty or invalid array "${field}"` })
          continue
        }
        const invalidItem = list.some(item => typeof item !== 'string' || item.trim().length === 0)
        if (invalidItem || new Set(list).size !== list.length) {
          errors.push({ icon: rec.name, error: `Invalid or duplicate entries in "${field}"` })
        }
      }
    }

    expect(errors).toEqual([])
  })

  it('enforces allowed SVG tags, exact root attributes, valid path grammar, and [0, 24] bounds', () => {
    const issues = []

    for (const rec of collection.records) {
      if (rec.svgCount !== 1) {
        issues.push({ icon: rec.name, error: `Expected 1 <svg>, got ${rec.svgCount}` })
        continue
      }

      const expectedRoot = {
        ...config.defaultSvgAttributes,
        class: `i i-${rec.name}`,
      }

      for (const [key, expectedVal] of Object.entries(expectedRoot)) {
        if (rec.rootAttrs[key] !== expectedVal) {
          issues.push({ icon: rec.name, error: `Root attr ${key}="${rec.rootAttrs[key]}" !== "${expectedVal}"` })
        }
      }

      if (Object.keys(rec.rootAttrs).length !== Object.keys(expectedRoot).length) {
        issues.push({ icon: rec.name, error: `Unexpected root attributes on ${rec.name}` })
      }

      for (const el of rec.elements || []) {
        if (!ALLOWED_TAGS.has(el.tag)) {
          issues.push({ icon: rec.name, error: `Forbidden tag <${el.tag}>` })
        }

        for (const attr of FORBIDDEN_ATTRS) {
          if (attr in el.attrs) {
            issues.push({ icon: rec.name, error: `Forbidden attr "${attr}" on <${el.tag}>` })
          }
        }

        if (el.pathError) {
          issues.push({ icon: rec.name, error: `Path parse error: ${el.pathError}` })
        }

        for (const coordAttr of [
          'x',
          'y',
          'cx',
          'cy',
          'x1',
          'y1',
          'x2',
          'y2',
        ]) {
          if (coordAttr in el.attrs) {
            const val = Number(el.attrs[coordAttr])
            if (Number.isNaN(val) || val < 0 || val > 24) {
              issues.push({ icon: rec.name, error: `Out-of-bounds ${coordAttr}=${el.attrs[coordAttr]}` })
            }
          }
        }

        if (el.tag === 'path' && el.commands) {
          for (const seg of el.commands) {
            const [ex, ey] = seg.end
            if (ex < -0.01 || ex > 24.01 || ey < -0.01 || ey > 24.01) {
              issues.push({ icon: rec.name, error: `Path endpoint [${ex}, ${ey}] outside [0, 24]` })
            }
          }
        }
      }
    }

    expect(issues).toEqual([])
  })

  it('keeps every SVG file idempotent under SVGO normalization', () => {
    const nonNormalized = []

    for (const rec of collection.records) {
      const { finalSvg } = normalizeSvgContent(rec.rawSvg, rec.name, {
        svgoConfig,
        defaultSvgAttributes: config.defaultSvgAttributes,
      })

      if (finalSvg !== rec.rawSvg) {
        nonNormalized.push(rec.name)
      }
    }

    expect(nonNormalized).toEqual([])
  })
})
