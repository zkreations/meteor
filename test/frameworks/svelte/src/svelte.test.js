import { rmSync } from 'node:fs'
import { resolve } from 'node:path'
import AlarmClock from '@meteor-icons/svelte/icons/alarm-clock'
import ArrowRight from '@meteor-icons/svelte/icons/arrow-right'
import Hamlet from '@meteor-icons/svelte/icons/hamlet'
import Mobile from '@meteor-icons/svelte/icons/mobile'
import Tag from '@meteor-icons/svelte/icons/tag'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { flushSync, mount, unmount } from 'svelte'
import { build as viteBuild } from 'vite'
import { afterEach, describe, expect, it } from 'vitest'
import {
  assertBarrelExports,
  assertRenderedSvg,
  assertSvgChildrenMatchCore,
  assertTreeShakenDist,
  WORKSPACE_ROOT,
} from '../../_shared/contract-helpers.mjs'

const sveltePkgDir = resolve(WORKSPACE_ROOT, 'packages/svelte')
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

let mountedInstance = null
let containerEl = null

function mountSvelte(Component, props = {}) {
  containerEl = document.createElement('div')
  document.body.appendChild(containerEl)
  mountedInstance = mount(Component, { target: containerEl, props })
  flushSync()
  return containerEl
}

afterEach(() => {
  if (mountedInstance) {
    unmount(mountedInstance)
    mountedInstance = null
  }
  if (containerEl) {
    containerEl.remove()
    containerEl = null
  }
})

describe('@meteor-icons/svelte (v5)', () => {
  it('exports all icons in index.js and index.d.ts', () => {
    assertBarrelExports(sveltePkgDir, { iconExt: 'svelte', indexExt: 'js' })
  })

  it('renders diverse icons natively with default attributes and parity', () => {
    for (const sample of SAMPLES) {
      const el = mountSvelte(sample.Component)
      const svg = el.querySelector('svg')

      assertRenderedSvg(svg, sample.name)
      assertSvgChildrenMatchCore(svg, sample.name)
      expect(svg.getAttribute('width')).toBe('24')
      expect(svg.getAttribute('height')).toBe('24')
      expect(svg.getAttribute('stroke')).toBe('currentColor')
      expect(svg.getAttribute('stroke-width')).toBe('2')

      unmount(mountedInstance)
      mountedInstance = null
      containerEl.remove()
      containerEl = null
    }
  })

  it('supports custom props and passthrough attributes without duplicated markup', () => {
    const fullEl = mountSvelte(ArrowRight, {
      'size': 48,
      'color': 'red',
      'strokeWidth': 1.5,
      'class': 'extra-class',
      'data-testid': 'full',
    })
    const fullSvg = fullEl.querySelector('svg')
    expect(fullSvg.getAttribute('width')).toBe('48')
    expect(fullSvg.getAttribute('stroke')).toBe('red')
    expect(fullSvg.getAttribute('stroke-width')).toBe('1.5')
    expect(fullSvg.getAttribute('data-testid')).toBe('full')
    assertRenderedSvg(fullSvg, 'arrow-right', { extraClass: 'extra-class' })

    unmount(mountedInstance)
    mountedInstance = null
    containerEl.remove()

    const alarmEl = mountSvelte(AlarmClock, {
      'class': 'icon-lg',
      'data-testid': 'alarm',
    })
    const alarmSvg = alarmEl.querySelector('svg')
    assertRenderedSvg(alarmSvg, 'alarm-clock', { extraClass: 'icon-lg' })
    expect(alarmSvg.querySelector('circle')?.namespaceURI).toBe('http://www.w3.org/2000/svg')
    expect(alarmSvg.querySelector('path')?.namespaceURI).toBe('http://www.w3.org/2000/svg')
  })

  it('tree-shakes in a real Vite production build', async () => {
    const distDir = resolve(harnessDir, 'dist')
    try {
      await viteBuild({
        root: resolve(harnessDir, 'consumer'),
        plugins: [
          svelte(),
        ],
        logLevel: 'silent',
        build: {
          outDir: distDir,
          emptyOutDir: true,
        },
      })

      assertTreeShakenDist(distDir, {
        expectedSnippets: ['alarm-clock', 'm1 4 3-3m16 0 3 3M12 7v5l3 3'],
      })
    }
    finally {
      rmSync(distDir, { recursive: true, force: true })
    }
  })
})
