import { describe, expect, it, vi } from 'vitest'
import { buildCounterLabel, isIconMatch } from '../../docs/src/features/icon-grid/iconSearchMatch.ts'
import {
  DEFAULT_ICON_SETTINGS,
  getIconSettings,
  resetIconSettings,
  setIconSettings,
} from '../../docs/src/features/icon-settings/settingsStore.ts'
import { extractPathSkeleton } from '../../docs/src/features/icon-skeleton/skeletonGeometry.ts'
import { GET } from '../../docs/src/pages/api/icons-search.json.ts'
import { clamp, safeParseInt } from '../../docs/src/shared/number.ts'
import { capitalize, normalize, toKebabCase, toPascalCase } from '../../docs/src/shared/stringCase.ts'

vi.mock('astro:content', () => ({
  getCollection: vi.fn(async () => [
    {
      data: {
        name: 'alarm-clock',
        title: 'Alarm Clock',
        categories: ['devices', 'time'],
        tags: ['clock', 'watch'],
        keywords: ['wake'],
      },
    },
    {
      data: {
        name: 'arrow-right',
        title: 'Arrow Right',
        categories: ['arrows'],
        tags: ['direction'],
        keywords: ['pointer'],
      },
    },
  ]),
}))

describe('docs utilities and search index', () => {
  it('formats string case helpers and numeric clamps accurately', () => {
    expect(toKebabCase('AlarmClock')).toBe('alarm-clock')
    expect(toKebabCase('ArrowUpRight')).toBe('arrow-up-right')
    expect(toPascalCase('alarm-clock')).toBe('AlarmClock')
    expect(normalize('  Alarm   CLOCK  ')).toBe('alarm clock')
    expect(capitalize('devices')).toBe('Devices')

    expect(clamp(5, 10, 20)).toBe(10)
    expect(clamp(25, 10, 20)).toBe(20)
    expect(clamp(15, 10, 20)).toBe(15)
    expect(safeParseInt('32px', 24)).toBe(32)
    expect(safeParseInt('not-a-number', 24)).toBe(24)
  })

  it('matches tokenized search queries and formats counter labels', () => {
    const index = 'alarm-clock alarm clock devices time wake'
    expect(isIconMatch(index, 'alarm time')).toBe(true)
    expect(isIconMatch(index, '  TIME  clock ')).toBe(true)
    expect(isIconMatch(index, 'missing')).toBe(false)
    expect(isIconMatch(index, '   ')).toBe(true)

    expect(buildCounterLabel(0)).toBe('Showing 0 icons')
    expect(buildCounterLabel(1)).toBe('Showing 1 icon')
    expect(buildCounterLabel(409)).toBe('Showing 409 icons')
  })

  it('builds /api/icons-search.json payload with normalized searchIndex and sorted categories', async () => {
    const response = await GET()
    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Type')).toContain('application/json')

    const payload = await response.json()
    expect(payload.icons).toEqual([
      {
        name: 'alarm-clock',
        searchIndex: 'alarm-clock alarm clock devices time clock watch wake',
      },
      {
        name: 'arrow-right',
        searchIndex: 'arrow-right arrow right arrows direction pointer',
      },
    ])
    expect(payload.categories).toEqual([
      { name: 'arrows', icon: 'arrow-right' },
      { name: 'devices', icon: 'alarm-clock' },
      { name: 'time', icon: 'alarm-clock' },
    ])
  })

  it('manages decoupled icon settings state cleanly', () => {
    resetIconSettings()
    expect(getIconSettings()).toEqual(DEFAULT_ICON_SETTINGS)

    setIconSettings({ color: '#ff0000', stroke: '1.5', size: '32' })
    const current = getIconSettings()
    expect(current).toEqual({ color: '#ff0000', stroke: '1.5', size: '32' })

    current.size = '99'
    expect(getIconSettings().size).toBe('32')
    resetIconSettings()
  })
})

describe('skeletonGeometry', () => {
  it('extracts anchors, controls, handles, reflected curves, and compact arcs via shared parser', () => {
    const arcSkeleton = extractPathSkeleton('M20 9H8a4 4 0 00-4 4v7m0-1a1 1 0 016.4-2.5')
    expect(arcSkeleton.controls).toEqual([])
    expect(arcSkeleton.handles).toEqual([])
    expect(arcSkeleton.anchors).toEqual([
      { x: 20, y: 9 },
      { x: 8, y: 9 },
      { x: 4, y: 13 },
      { x: 4, y: 20 },
      { x: 4, y: 19 },
      { x: 10.4, y: 16.5 },
    ])

    const cubicSkeleton = extractPathSkeleton('M0 0C2 0 4 2 6 4s4 4 6 2')
    expect(cubicSkeleton.anchors).toEqual([
      { x: 0, y: 0 },
      { x: 6, y: 4 },
      { x: 12, y: 6 },
    ])
    expect(cubicSkeleton.controls).toEqual([
      { x: 2, y: 0 },
      { x: 4, y: 2 },
      { x: 10, y: 8 },
    ])
    expect(cubicSkeleton.handles).toEqual([
      { x1: 0, y1: 0, x2: 2, y2: 0 },
      { x1: 6, y1: 4, x2: 4, y2: 2 },
      { x1: 6, y1: 4, x2: 8, y2: 6 },
      { x1: 12, y1: 6, x2: 10, y2: 8 },
    ])

    const quadSkeleton = extractPathSkeleton('M2 10Q6 2 10 10t8 0')
    expect(quadSkeleton.controls).toEqual([
      { x: 6, y: 2 },
      { x: 14, y: 18 },
    ])
    expect(quadSkeleton.anchors).toEqual([
      { x: 2, y: 10 },
      { x: 10, y: 10 },
      { x: 18, y: 10 },
    ])

    expect(extractPathSkeleton('')).toEqual({
      anchors: [],
      controls: [],
      handles: [],
    })
  })
})
