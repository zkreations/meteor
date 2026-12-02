import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { analyzeArrowheads, isCornerArc90 } from '../../build/core/svg-path-parser.js'
import {
  ALLOWED_BORDER_RADII,
  ALLOWED_DIAG_ARROW_LENGTHS,
  ALLOWED_ORTHO_ARROW_LENGTHS,
  extractNumbers,
  getDecimalPlaces,
  loadIconCollection,
} from './lib/icon-scanner.js'

const baseline = JSON.parse(
  readFileSync(resolve(import.meta.dirname, 'design-baseline.json'), 'utf8'),
)

function sortUnique(values) {
  return [
    ...new Set(values),
  ].sort()
}

describe('icon design consistency (with baseline)', () => {
  const collection = loadIconCollection()

  it('flags geometric duplicates beyond the documented baseline', () => {
    const byMarkup = new Map()

    for (const rec of collection.records) {
      if (!rec.innerMarkup) {
        continue
      }
      const group = byMarkup.get(rec.innerMarkup) || []
      group.push(rec.name)
      byMarkup.set(rec.innerMarkup, group)
    }

    const actualDuplicates = [
      ...byMarkup.values(),
    ]
      .filter(group => group.length > 1)
      .map(group => group.sort())
      .sort((a, b) => a[0].localeCompare(b[0]))

    expect(actualDuplicates).toEqual(baseline.duplicates)
  })

  it('enforces allowed border radii {1,2,3,4,6,8}, no redundant ry, and standard 18x18 squares', () => {
    const badRxIcons = []
    const redundantRyIcons = []
    const nonStandardSquares = []

    for (const rec of collection.records) {
      for (const el of rec.elements || []) {
        if (el.tag !== 'rect') {
          continue
        }

        const { rx, ry, width, height, x, y } = el.attrs
        if (rx !== undefined && !ALLOWED_BORDER_RADII.has(rx)) {
          badRxIcons.push(rec.name)
        }
        if (ry !== undefined) {
          redundantRyIcons.push(rec.name)
        }
        if (width === '18' && height === '18' && (x !== '3' || y !== '3' || rx !== '2')) {
          nonStandardSquares.push(rec.name)
        }
      }
    }

    expect(sortUnique(badRxIcons)).toEqual(baseline.rectRx)
    expect(sortUnique(redundantRyIcons)).toEqual(baseline.rectRy)
    expect(sortUnique(nonStandardSquares)).toEqual([])
  })

  it('prevents new child fill/stroke/opacity style overrides', () => {
    const overrideIcons = []

    for (const rec of collection.records) {
      for (const el of rec.elements || []) {
        if ([
          'fill',
          'stroke',
          'stroke-width',
          'opacity',
        ].some(attr => attr in el.attrs)) {
          overrideIcons.push(rec.name)
        }
      }
    }

    expect(sortUnique(overrideIcons)).toEqual(baseline.childStyleOverrides)
  })

  it('prevents new coordinates with more than 2 decimal places', () => {
    const highPrecisionIcons = []

    for (const rec of collection.records) {
      let hasHighPrecision = false

      for (const el of rec.elements || []) {
        for (const [key, val] of Object.entries(el.attrs)) {
          if (key === 'd') {
            continue
          }
          if (extractNumbers(val).some(n => getDecimalPlaces(n) > 2)) {
            hasHighPrecision = true
          }
        }

        if (el.commands) {
          for (const seg of el.commands) {
            if (seg.rawParams.some(p => getDecimalPlaces(p) > 2)) {
              hasHighPrecision = true
            }
          }
        }
      }

      if (hasHighPrecision) {
        highPrecisionIcons.push(rec.name)
      }
    }

    expect(sortUnique(highPrecisionIcons)).toEqual(baseline.highPrecisionIcons)
  })

  it('enforces allowed radii {1,2,3,4,6,8} on 90-degree corner arcs', () => {
    const badCornerArcIcons = []

    for (const rec of collection.records) {
      for (const el of rec.elements || []) {
        if (!el.commands) {
          continue
        }
        for (const seg of el.commands) {
          if (seg.cmd.toUpperCase() !== 'A' || !isCornerArc90(seg)) {
            continue
          }
          const [rx, ry] = seg.rawParams
          if (rx !== ry || !ALLOWED_BORDER_RADII.has(rx)) {
            badCornerArcIcons.push(rec.name)
          }
        }
      }
    }

    expect(sortUnique(badCornerArcIcons)).toEqual(baseline.nonAllowedCornerArcs)
  })

  it('enforces arrowhead lengths (5,6,10 orthogonal; 3,4,5,7 diagonal) in arrows category', () => {
    const badOrthoIcons = []
    const badDiagIcons = []

    for (const rec of collection.records) {
      const categories = rec.meta?.categories || []
      if (!categories.includes('arrows')) {
        continue
      }

      const allCommands = (rec.elements || [])
        .filter(el => el.tag === 'path' && el.commands)
        .flatMap(el => el.commands)

      const { orthoHeads, diagHeads } = analyzeArrowheads(allCommands)

      if (orthoHeads.some(len => !ALLOWED_ORTHO_ARROW_LENGTHS.has(len))) {
        badOrthoIcons.push(rec.name)
      }
      if (diagHeads.some(len => !ALLOWED_DIAG_ARROW_LENGTHS.has(len))) {
        badDiagIcons.push(rec.name)
      }
    }

    expect(sortUnique(badOrthoIcons)).toEqual([])
    expect(sortUnique(badDiagIcons)).toEqual(baseline.arrowDiagLengthIcons)
  })
})
