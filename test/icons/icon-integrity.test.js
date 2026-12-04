import { describe, expect, it } from 'vitest'
import { ALLOWED_TAGS, loadIconCollection } from './lib/icon-scanner.js'

const FORBIDDEN_ATTRS = ['id', 'style', 'transform']
const ALLOWED_COLOR_VALUES = new Set(['currentColor', 'none'])
const COORD_ATTRS = [
  'x',
  'y',
  'cx',
  'cy',
  'x1',
  'y1',
  'x2',
  'y2',
]

describe('icon structural integrity', () => {
  const { records } = loadIconCollection()

  it('contains a complete non-empty icon catalog', () => {
    expect(records.length).toBeGreaterThan(400)
  })

  it('enforces allowed SVG tags, valid path grammar, non-empty shapes, and [0, 24] bounds', () => {
    const issues = []

    for (const rec of records) {
      if (rec.svgCount !== 1) {
        issues.push({ icon: rec.name, error: rec.svgError || `Expected 1 <svg>, got ${rec.svgCount}` })
        continue
      }

      const elements = rec.elements || []
      if (elements.length === 0) {
        issues.push({ icon: rec.name, error: 'SVG has no child elements' })
        continue
      }

      for (const el of elements) {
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

        for (const coordAttr of COORD_ATTRS) {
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

  it('prevents exact geometric duplicates across icons', () => {
    const byMarkup = new Map()

    for (const rec of records) {
      if (!rec.innerMarkup) {
        continue
      }
      const group = byMarkup.get(rec.innerMarkup) || []
      group.push(rec.name)
      byMarkup.set(rec.innerMarkup, group)
    }

    const duplicates = [
      ...byMarkup.values(),
    ]
      .filter(group => group.length > 1)
      .map(group => group.sort())
      .sort((a, b) => a[0].localeCompare(b[0]))

    expect(duplicates).toEqual([])
  })

  it('forbids hardcoded child colors and presentation overrides', () => {
    const issues = []

    for (const rec of records) {
      for (const el of rec.elements || []) {
        for (const colorAttr of ['fill', 'stroke']) {
          if (colorAttr in el.attrs && !ALLOWED_COLOR_VALUES.has(el.attrs[colorAttr])) {
            issues.push({
              icon: rec.name,
              error: `Hardcoded ${colorAttr}="${el.attrs[colorAttr]}" on <${el.tag}>`,
            })
          }
        }

        for (const overrideAttr of ['stroke-width', 'opacity']) {
          if (overrideAttr in el.attrs) {
            issues.push({
              icon: rec.name,
              error: `Forbidden child override "${overrideAttr}" on <${el.tag}>`,
            })
          }
        }
      }
    }

    expect(issues).toEqual([])
  })
})
