import { rmSync } from 'node:fs'
import { resolve } from 'node:path'
import AlarmClock from '@meteor-icons/preact/icons/alarm-clock'
import ArrowRight from '@meteor-icons/preact/icons/arrow-right'
import Hamlet from '@meteor-icons/preact/icons/hamlet'
import Mobile from '@meteor-icons/preact/icons/mobile'
import Tag from '@meteor-icons/preact/icons/tag'
import { createRef, h, render } from 'preact'
import { build as viteBuild } from 'vite'
import { afterEach, describe, expect, it } from 'vitest'
import { createIcon } from '../../../../packages/preact/src/create-icon.js'
import {
  assertBarrelExports,
  assertRenderedSvg,
  assertSvgChildrenMatchCore,
  assertTreeShakenDist,
  WORKSPACE_ROOT,
} from '../../_shared/contract-helpers.mjs'

const preactPkgDir = resolve(WORKSPACE_ROOT, 'packages/preact')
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

let containerEl = null

function renderPreact(vnode) {
  containerEl = document.createElement('div')
  document.body.appendChild(containerEl)
  render(vnode, containerEl)
  return containerEl
}

afterEach(() => {
  if (containerEl) {
    render(null, containerEl)
    containerEl.remove()
    containerEl = null
  }
})

describe('@meteor-icons/preact', () => {
  it('exports all icons in index.js and index.d.ts', () => {
    assertBarrelExports(preactPkgDir, { iconExt: 'js' })
  })

  it('renders diverse icons natively with default attributes and parity', () => {
    for (const sample of SAMPLES) {
      const el = renderPreact(h(sample.Component, {}))
      const svg = el.querySelector('svg')

      assertRenderedSvg(svg, sample.name)
      assertSvgChildrenMatchCore(svg, sample.name)
      expect(svg.getAttribute('width')).toBe('24')
      expect(svg.getAttribute('height')).toBe('24')
      expect(svg.getAttribute('stroke')).toBe('currentColor')
      expect(svg.getAttribute('stroke-width')).toBe('2')

      render(null, containerEl)
      containerEl.remove()
      containerEl = null
    }
  })

  it('supports custom props, refs, and normalized custom children', () => {
    const ref = createRef()
    const el = renderPreact(
      h('div', {}, [
        h(ArrowRight, {
          'key': 'full',
          ref,
          'size': 48,
          'color': 'red',
          'strokeWidth': 1.5,
          'className': 'extra-class',
          'data-testid': 'full',
        }),
        h(AlarmClock, {
          key: 'alarm',
          className: 'icon-lg',
        }),
      ]),
    )

    const svgs = el.querySelectorAll('svg')
    const refTarget = ref.current?.base || ref.current
    expect(refTarget).toBe(svgs[0])
    expect(svgs[0].getAttribute('width')).toBe('48')
    expect(svgs[0].getAttribute('stroke')).toBe('red')
    expect(svgs[0].getAttribute('stroke-width')).toBe('1.5')
    expect(svgs[0].getAttribute('data-testid')).toBe('full')
    assertRenderedSvg(svgs[0], 'arrow-right', { extraClass: 'extra-class' })
    assertRenderedSvg(svgs[1], 'alarm-clock', { extraClass: 'icon-lg' })

    const classEl = renderPreact(
      h('div', {}, [
        h(ArrowRight, {
          key: 'cls-only',
          class: 'preact-cls',
        }),
        h(ArrowRight, {
          key: 'cls-both',
          class: 'cls-a',
          className: 'cls-b',
        }),
      ]),
    )
    const classSvgs = classEl.querySelectorAll('svg')
    assertRenderedSvg(classSvgs[0], 'arrow-right', { extraClass: 'preact-cls' })
    assertRenderedSvg(classSvgs[1], 'arrow-right', { extraClass: 'cls-b cls-a' })

    const Custom = createIcon('custom-shape', [
      {
        tag: 'g',
        attrs: { className: 'grp', strokeWidth: '3', fillRule: 'evenodd' },
        children: [
          {
            tag: 'path',
            attrs: { d: 'M0 0h1', clipRule: 'evenodd' },
          },
        ],
      },
    ])
    expect(Custom.displayName).toBe('custom-shape')
    const customContainer = document.createElement('div')
    document.body.appendChild(customContainer)
    render(h(Custom, {}), customContainer)
    expect(customContainer.querySelector('g')?.getAttribute('stroke-width')).toBe('3')
    expect(customContainer.querySelector('path')?.getAttribute('clip-rule')).toBe('evenodd')
    render(null, customContainer)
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
