import { describe, expect, it, vi } from 'vitest'
import { getRelatedIcons } from '../../docs/src/features/icon-detail/relatedIcons.ts'
import { partitionRankedResults, rankIcons, scoreIconMatch } from '../../docs/src/features/icon-grid/iconSearchMatch.ts'
import {
  DEFAULT_ICON_SETTINGS,
  getIconSettings,
  setIconSettings,
} from '../../docs/src/features/icon-settings/settingsStore.ts'
import { extractPathSkeleton } from '../../docs/src/features/icon-skeleton/skeletonGeometry.ts'
import { GET } from '../../docs/src/pages/api/icons-search.json.ts'
import { clamp, safeParseInt } from '../../docs/src/shared/number.ts'
import { capitalize, normalize, toKebabCase, toPascalCase } from '../../docs/src/shared/stringCase.ts'
import { sanitizeSliderValue, valueToNearestStepIndex, valueToStepProgress } from '../../docs/src/shared/ui/stepSlider.ts'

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

  it('scores, ranks, and partitions search matches by field relevance', () => {
    const catalog = [
      {
        name: 'direction-sign',
        title: 'Sign',
        categories: ['arrows'],
        tags: ['home'],
        keywords: [],
      },
      {
        name: 'house',
        title: 'House',
        categories: ['general'],
        tags: ['building'],
        keywords: ['home'],
      },
      {
        name: 'smart-home',
        title: 'Smart Home',
        categories: ['devices'],
        tags: ['iot'],
        keywords: [],
      },
      {
        name: 'home-alt',
        title: 'Home Alt',
        categories: ['general'],
        tags: ['main'],
        keywords: [],
      },
      {
        name: 'home',
        title: 'Home',
        categories: ['navigation'],
        tags: ['main'],
        keywords: [],
      },
    ]

    expect(scoreIconMatch(catalog[4], '   ')).toBe(0)
    expect(scoreIconMatch(catalog[4], 'home')).toBeGreaterThan(scoreIconMatch(catalog[3], 'home'))
    expect(scoreIconMatch(catalog[3], 'home')).toBeGreaterThan(scoreIconMatch(catalog[2], 'home'))
    expect(scoreIconMatch(catalog[2], 'home')).toBeGreaterThan(scoreIconMatch(catalog[0], 'home'))
    expect(scoreIconMatch(catalog[0], 'home')).toBeGreaterThan(scoreIconMatch(catalog[1], 'home'))

    const ranked = rankIcons(catalog, 'home')
    expect(ranked.map(item => item.name)).toEqual([
      'home',
      'home-alt',
      'smart-home',
      'direction-sign',
      'house',
    ])

    expect(partitionRankedResults(ranked, 'all')).toEqual({
      inCategory: ranked,
      otherCategories: [],
    })

    const partitioned = partitionRankedResults(ranked, 'general')
    expect(partitioned.inCategory.map(item => item.name)).toEqual(['home-alt', 'house'])
    expect(partitioned.otherCategories.map(item => item.name)).toEqual(['home', 'smart-home', 'direction-sign'])
  })

  it('builds /api/icons-search.json payload with structured fields and sorted categories', async () => {
    const response = await GET()
    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Type')).toContain('application/json')

    const payload = await response.json()
    expect(payload.icons).toEqual([
      {
        name: 'alarm-clock',
        title: 'alarm clock',
        categories: ['devices', 'time'],
        tags: ['clock', 'watch'],
        keywords: ['wake'],
      },
      {
        name: 'arrow-right',
        title: 'arrow right',
        categories: ['arrows'],
        tags: ['direction'],
        keywords: ['pointer'],
      },
    ])
    expect(payload.categories).toEqual([
      { name: 'arrows', icon: 'arrow-right' },
      { name: 'devices', icon: 'alarm-clock' },
      { name: 'time', icon: 'alarm-clock' },
    ])
  })

  it('computes related icons ordered by tag, category, and keyword affinity', () => {
    const target = {
      name: 'alarm-clock',
      categories: ['devices'],
      tags: ['clock', 'time'],
      keywords: ['wake'],
    }
    const allIcons = [
      target,
      {
        name: 'watch',
        categories: ['devices'],
        tags: ['clock'],
        keywords: [],
      },
      {
        name: 'timer',
        categories: ['time'],
        tags: ['clock', 'time'],
        keywords: [],
      },
      {
        name: 'phone',
        categories: ['devices'],
        tags: ['call'],
        keywords: [],
      },
      {
        name: 'sun',
        categories: ['weather'],
        tags: ['morning'],
        keywords: ['wake'],
      },
      {
        name: 'bell',
        categories: ['ui'],
        tags: ['alert'],
        keywords: ['sound'],
      },
    ]

    const related = getRelatedIcons(target, allIcons, 3)
    expect(related).toEqual([
      { name: 'timer', slug: 'timer' },
      { name: 'watch', slug: 'watch' },
      { name: 'phone', slug: 'phone' },
    ])
  })

  it('manages decoupled icon settings state cleanly', () => {
    expect(getIconSettings()).toEqual(DEFAULT_ICON_SETTINGS)

    setIconSettings({ color: '#ff0000', stroke: '1.5', size: '32' })
    const current = getIconSettings()
    expect(current).toEqual({ color: '#ff0000', stroke: '1.5', size: '32' })

    current.size = '99'
    expect(getIconSettings().size).toBe('32')
    setIconSettings(DEFAULT_ICON_SETTINGS)
  })

  it('computes step slider progress, nearest index, and sanitized values accurately', () => {
    const sizeSteps = [
      16,
      24,
      32,
      48,
      64,
      96,
      128,
      256,
      512,
      1024,
    ]
    const strokeSteps = [1, 1.25, 1.5, 1.75, 2]

    expect(valueToStepProgress(16, sizeSteps)).toBe(0)
    expect(valueToStepProgress(1024, sizeSteps)).toBe(100)
    expect(valueToStepProgress(32, sizeSteps)).toBeCloseTo((2 / 9) * 100, 4)
    expect(valueToStepProgress(37, sizeSteps)).toBeCloseTo(((2 + 5 / 16) / 9) * 100, 4)
    expect(valueToStepProgress(1.3, strokeSteps)).toBeCloseTo(30, 4)

    expect(valueToNearestStepIndex(37, sizeSteps)).toBe(2)
    expect(valueToNearestStepIndex(45, sizeSteps)).toBe(3)
    expect(valueToNearestStepIndex(1.3, strokeSteps)).toBe(1)

    expect(sanitizeSliderValue('37', 16, 1024, 1, 24)).toBe(37)
    expect(sanitizeSliderValue('4', 16, 1024, 1, 24)).toBe(16)
    expect(sanitizeSliderValue('2000', 16, 1024, 1, 24)).toBe(1024)
    expect(sanitizeSliderValue('1.3', 1, 2, 0.1, 2)).toBe(1.3)
    expect(sanitizeSliderValue('1.25', 1, 2, 0.1, 2)).toBe(1.25)
    expect(sanitizeSliderValue('1.2000000000000002', 1, 2, 0.1, 2)).toBe(1.2)
    expect(sanitizeSliderValue('invalid', 1, 2, 0.1, 2)).toBe(2)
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
