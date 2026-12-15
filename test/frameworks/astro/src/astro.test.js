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
  getIconPathData,
  WORKSPACE_ROOT,
} from '../../_shared/contract-helpers.mjs'

const astroPkgDir = resolve(WORKSPACE_ROOT, 'packages/astro')
const harnessDir = resolve(import.meta.dirname, '..')

const SAMPLES = [
  {
    name: 'arrow-right',
    Component: ArrowRight,
  },
  {
    name: 'alarm-clock',
    Component: AlarmClock,
  },
  {
    name: 'mobile',
    Component: Mobile,
  },
  {
    name: 'tag',
    Component: Tag,
  },
  {
    name: 'hamlet',
    Component: Hamlet,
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
    }
  })

  it('supports custom props and passthrough attributes via AstroContainer', async () => {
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

    const alarmHtml = await container.renderToString(AlarmClock, {
      props: {
        'class': 'icon-lg',
        'data-testid': 'alarm',
      },
    })
    const alarmSvg = parseSvg(alarmHtml)
    assertRenderedSvg(alarmSvg, 'alarm-clock', { extraClass: 'icon-lg' })
    expect(alarmSvg.querySelector('circle')).not.toBeNull()
    expect(alarmSvg.querySelector('path')).not.toBeNull()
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
        expectedSnippets: [
          'i-alarm-clock',
          getIconPathData('alarm-clock'),
        ],
        forbiddenSnippets: [
          getIconPathData('youtube'),
          'alarm-snooze',
          'i-youtube',
          'i-hamlet',
          'minimal=',
        ],
      })
    }
    finally {
      rmSync(distDir, { recursive: true, force: true })
    }
  })
})
