import { rmSync } from 'node:fs'
import { resolve } from 'node:path'
import AlarmClock from '@meteor-icons/react/icons/alarm-clock'
import ArrowRight from '@meteor-icons/react/icons/arrow-right'
import Hamlet from '@meteor-icons/react/icons/hamlet'
import Mobile from '@meteor-icons/react/icons/mobile'
import Tag from '@meteor-icons/react/icons/tag'
import React, { createRef } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { build as viteBuild } from 'vite'
import { afterEach, describe, expect, it } from 'vitest'
import { createIcon } from '../../../../packages/react/src/create-icon.js'
import {
  assertBarrelExports,
  assertRenderedSvg,
  assertSvgChildrenMatchCore,
  assertTreeShakenDist,
  WORKSPACE_ROOT,
} from '../../_shared/contract-helpers.mjs'

const reactPkgDir = resolve(WORKSPACE_ROOT, 'packages/react')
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

let mountedRoot = null
let containerEl = null

function renderReact(element) {
  containerEl = document.createElement('div')
  document.body.appendChild(containerEl)
  mountedRoot = createRoot(containerEl)
  flushSync(() => {
    mountedRoot.render(element)
  })
  return containerEl
}

afterEach(() => {
  if (mountedRoot) {
    flushSync(() => mountedRoot.unmount())
    mountedRoot = null
  }
  if (containerEl) {
    containerEl.remove()
    containerEl = null
  }
})

describe('@meteor-icons/react', () => {
  it('exports all icons in index.js and index.d.ts', () => {
    assertBarrelExports(reactPkgDir, { iconExt: 'js' })
  })

  it('renders diverse icons natively with default attributes and parity', () => {
    for (const sample of SAMPLES) {
      const el = renderReact(React.createElement(sample.Component))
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

      flushSync(() => mountedRoot.unmount())
      mountedRoot = null
    }
  })

  it('supports custom props, minimal mode, refs, and normalized custom children', () => {
    const ref = createRef()
    const el = renderReact(
      React.createElement('div', null, [
        React.createElement(ArrowRight, {
          'key': 'full',
          ref,
          'size': 48,
          'color': 'red',
          'strokeWidth': 1.5,
          'className': 'extra-class',
          'data-testid': 'full',
        }),
        React.createElement(AlarmClock, {
          key: 'min',
          minimal: true,
          className: 'icon-lg',
        }),
      ]),
    )

    const svgs = el.querySelectorAll('svg')
    expect(ref.current).toBe(svgs[0])
    expect(svgs[0].getAttribute('width')).toBe('48')
    expect(svgs[0].getAttribute('stroke')).toBe('red')
    expect(svgs[0].getAttribute('stroke-width')).toBe('1.5')
    expect(svgs[0].getAttribute('data-testid')).toBe('full')
    assertRenderedSvg(svgs[0], 'arrow-right', { extraClass: 'extra-class' })
    assertRenderedSvg(svgs[1], 'alarm-clock', { minimal: true, extraClass: 'icon-lg' })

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
    const customEl = renderReact(React.createElement(Custom))
    expect(customEl.querySelector('g')?.getAttribute('stroke-width')).toBe('3')
    expect(customEl.querySelector('path')?.getAttribute('clip-rule')).toBe('evenodd')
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
