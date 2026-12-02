import { rmSync } from 'node:fs'
import { resolve } from 'node:path'
import AlarmClock from '@meteor-icons/vue/icons/alarm-clock'
import ArrowRight from '@meteor-icons/vue/icons/arrow-right'
import Hamlet from '@meteor-icons/vue/icons/hamlet'
import Mobile from '@meteor-icons/vue/icons/mobile'
import Tag from '@meteor-icons/vue/icons/tag'
import { build as viteBuild } from 'vite'
import { afterEach, describe, expect, it } from 'vitest'
import { createApp, h } from 'vue'
import { createIcon } from '../../../../packages/vue/src/create-icon.js'
import {
  assertBarrelExports,
  assertRenderedSvg,
  assertSvgChildrenMatchCore,
  assertTreeShakenDist,
  WORKSPACE_ROOT,
} from '../../_shared/contract-helpers.mjs'

const vuePkgDir = resolve(WORKSPACE_ROOT, 'packages/vue')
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

let mountedApp = null
let containerEl = null

function renderVue(renderFn) {
  containerEl = document.createElement('div')
  document.body.appendChild(containerEl)
  mountedApp = createApp({ render: renderFn })
  mountedApp.mount(containerEl)
  return containerEl
}

afterEach(() => {
  if (mountedApp) {
    mountedApp.unmount()
    mountedApp = null
  }
  if (containerEl) {
    containerEl.remove()
    containerEl = null
  }
})

describe('@meteor-icons/vue', () => {
  it('exports all icons in index.js and index.d.ts', () => {
    assertBarrelExports(vuePkgDir, { iconExt: 'js' })
  })

  it('renders diverse icons natively with default attributes and parity', () => {
    for (const sample of SAMPLES) {
      const el = renderVue(() => h(sample.Component))
      const svg = el.querySelector('svg')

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

      mountedApp.unmount()
      mountedApp = null
      containerEl.remove()
      containerEl = null
    }
  })

  it('supports custom props, minimal mode, and dashed attributes in custom icons', () => {
    const el = renderVue(() => h('div', {}, [
      h(ArrowRight, {
        'size': 48,
        'color': 'red',
        'strokeWidth': 1.5,
        'class': 'extra-class',
        'data-testid': 'full',
      }),
      h(AlarmClock, {
        minimal: true,
        class: 'icon-lg',
      }),
    ]))

    const svgs = el.querySelectorAll('svg')
    expect(svgs[0].getAttribute('width')).toBe('48')
    expect(svgs[0].getAttribute('stroke')).toBe('red')
    expect(svgs[0].getAttribute('stroke-width')).toBe('1.5')
    expect(svgs[0].getAttribute('data-testid')).toBe('full')
    assertRenderedSvg(svgs[0], 'arrow-right', { extraClass: 'extra-class' })
    assertRenderedSvg(svgs[1], 'alarm-clock', { minimal: true, extraClass: 'icon-lg' })

    const Custom = createIcon('custom-shape', [
      {
        tag: 'g',
        attrs: { 'class': 'grp', 'stroke-width': '3', 'stroke-dasharray': '4 2' },
        children: [
          {
            tag: 'path',
            attrs: { 'd': 'M0 0h1', 'clip-rule': 'evenodd' },
          },
        ],
      },
    ])
    expect(Custom.name).toBe('custom-shape')
    const customContainer = document.createElement('div')
    document.body.appendChild(customContainer)
    const customApp = createApp({
      render: () => h(Custom),
    })
    customApp.mount(customContainer)
    expect(customContainer.querySelector('g')?.getAttribute('stroke-dasharray')).toBe('4 2')
    expect(customContainer.querySelector('path')?.getAttribute('clip-rule')).toBe('evenodd')
    customApp.unmount()
    customContainer.remove()
  })

  it('tree-shakes in a real Vite production build', async () => {
    const distDir = resolve(harnessDir, 'dist')
    try {
      await viteBuild({
        root: resolve(harnessDir, 'consumer'),
        logLevel: 'silent',
        build: {
          outDir: distDir,
          emptyOutDir: true,
        },
      })

      assertTreeShakenDist(distDir)
    }
    finally {
      rmSync(distDir, { recursive: true, force: true })
    }
  })
})
