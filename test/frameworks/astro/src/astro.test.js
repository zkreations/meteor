import { execFileSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import { resolve } from 'node:path'
import AlarmClock from '@meteor-icons/astro/icons/alarm-clock'
import ArrowRight from '@meteor-icons/astro/icons/arrow-right'
import Hamlet from '@meteor-icons/astro/icons/hamlet'
import Mobile from '@meteor-icons/astro/icons/mobile'
import Tag from '@meteor-icons/astro/icons/tag'
import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { Window } from 'happy-dom'
import { describe, expect, it } from 'vitest'
import {
  assertBarrelExports,
  assertRenderedSvg,
  assertSvgChildrenMatchCore,
  assertTreeShakenDist,
  WORKSPACE_ROOT,
} from '../../_shared/contract-helpers.mjs'

const astroPkgDir = resolve(WORKSPACE_ROOT, 'packages/astro')
const harnessDir = resolve(import.meta.dirname, '..')

const SAMPLES = [
  {
    name: 'arrow-right',
    Component: ArrowRight,
    tags: ['path'],
  },
  {
    name: 'alarm-clock',
    Component: AlarmClock,
    tags: ['circle', 'path'],
  },
  {
    name: 'mobile',
    Component: Mobile,
    tags: ['rect', 'path'],
  },
  {
    name: 'tag',
    Component: Tag,
    tags: ['path', 'circle'],
    circleFill: 'currentColor',
  },
  {
    name: 'hamlet',
    Component: Hamlet,
    tags: ['path'],
  },
]

function parseSvg(html) {
  const win = new Window()
  win.document.body.innerHTML = html
  return win.document.querySelector('svg')
}

describe('@meteor-icons/astro', () => {
  it('exports all icons in index.js and index.d.ts', () => {
    assertBarrelExports(astroPkgDir, { iconExt: 'astro', indexExt: 'js' })
  })

  it('renders diverse icons via AstroContainer with default attributes and parity', async () => {
    const container = await AstroContainer.create()

    for (const sample of SAMPLES) {
      const html = await container.renderToString(sample.Component)
      const svg = parseSvg(html)

      assertRenderedSvg(svg, sample.name)
      assertSvgChildrenMatchCore(svg, sample.name)
      expect(svg.getAttribute('width')).toBe('24')
      expect(svg.getAttribute('height')).toBe('24')
      expect(svg.getAttribute('stroke')).toBe('currentColor')
      expect(svg.getAttribute('stroke-width')).toBe('2')

      for (const tag of sample.tags) {
        expect(svg.querySelector(tag)).not.toBeNull()
      }
      if (sample.circleFill) {
        expect(svg.querySelector('circle')?.getAttribute('fill')).toBe(sample.circleFill)
      }
    }
  })

  it('supports custom props, passthrough attributes, and minimal mode via AstroContainer', async () => {
    const container = await AstroContainer.create()

    const fullHtml = await container.renderToString(ArrowRight, {
      props: {
        'size': 48,
        'color': 'red',
        'strokeWidth': 1.5,
        'class': 'extra-class',
        'data-testid': 'full',
      },
    })
    const fullSvg = parseSvg(fullHtml)
    expect(fullSvg.getAttribute('width')).toBe('48')
    expect(fullSvg.getAttribute('stroke')).toBe('red')
    expect(fullSvg.getAttribute('stroke-width')).toBe('1.5')
    expect(fullSvg.getAttribute('data-testid')).toBe('full')
    assertRenderedSvg(fullSvg, 'arrow-right', { extraClass: 'extra-class' })

    const minHtml = await container.renderToString(AlarmClock, {
      props: {
        'minimal': true,
        'class': 'icon-lg',
        'data-testid': 'min',
      },
    })
    const minSvg = parseSvg(minHtml)
    assertRenderedSvg(minSvg, 'alarm-clock', { minimal: true, extraClass: 'icon-lg' })
    expect(minSvg.querySelector('circle')).not.toBeNull()
    expect(minSvg.querySelector('path')).not.toBeNull()
  })

  it('builds a real Astro consumer page without bundling unused icons', () => {
    const distDir = resolve(harnessDir, 'dist')
    const astroBin = resolve(harnessDir, 'node_modules/astro/bin/astro.mjs')
    try {
      execFileSync(
        'node',
        [
          astroBin,
          'build',
          '--root',
          resolve(harnessDir, 'consumer'),
        ],
        { cwd: harnessDir, stdio: 'pipe' },
      )

      assertTreeShakenDist(distDir, {
        expectedSnippets: ['i-alarm-clock', 'm1 4 3-3m16 0 3 3M12 7v5l3 3'],
      })
    }
    finally {
      rmSync(distDir, { recursive: true, force: true })
    }
  })
})
