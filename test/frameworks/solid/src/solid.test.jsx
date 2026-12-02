import { rmSync } from 'node:fs'
import { resolve } from 'node:path'
import AlarmClock from '@meteor-icons/solid/icons/alarm-clock'
import ArrowRight from '@meteor-icons/solid/icons/arrow-right'
import Hamlet from '@meteor-icons/solid/icons/hamlet'
import Mobile from '@meteor-icons/solid/icons/mobile'
import Tag from '@meteor-icons/solid/icons/tag'
import solid from '@solidjs/vite-plugin'
import { render } from '@solidjs/web'
import { createSignal, flush } from 'solid-js'
import { build as viteBuild } from 'vite'
import { afterEach, describe, expect, it } from 'vitest'
import { createIcon } from '../../../../packages/solid/src/create-icon.jsx'
import {
  assertBarrelExports,
  assertRenderedSvg,
  assertSvgChildrenMatchCore,
  assertTreeShakenDist,
  WORKSPACE_ROOT,
} from '../../_shared/contract-helpers.mjs'

const solidPkgDir = resolve(WORKSPACE_ROOT, 'packages/solid')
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

let disposeFn = null
let containerEl = null

function mountSolid(view) {
  containerEl = document.createElement('div')
  document.body.appendChild(containerEl)
  disposeFn = render(view, containerEl)
  return containerEl
}

afterEach(() => {
  if (disposeFn) {
    disposeFn()
    disposeFn = null
  }
  if (containerEl) {
    containerEl.remove()
    containerEl = null
  }
})

describe('@meteor-icons/solid (v2)', () => {
  it('exports all icons in index.jsx and index.d.ts', () => {
    assertBarrelExports(solidPkgDir, { iconExt: 'jsx' })
  })

  it('renders diverse icons natively with default attributes and parity', () => {
    for (const sample of SAMPLES) {
      const el = mountSolid(() => <sample.Component />)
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

      disposeFn()
      disposeFn = null
      containerEl.remove()
      containerEl = null
    }
  })

  it('preserves fine-grained reactivity for size, color, class, and minimal props', () => {
    const [size, setSize] = createSignal(24)
    const [minimal, setMinimal] = createSignal(false)
    const [extraClass, setExtraClass] = createSignal('initial')

    const el = mountSolid(() => (
      <ArrowRight
        size={size()}
        color="red"
        strokeWidth={1.5}
        minimal={minimal()}
        class={extraClass()}
        data-testid="reactive-icon"
      />
    ))

    const svg = el.querySelector('svg')
    expect(svg.getAttribute('width')).toBe('24')
    expect(svg.getAttribute('stroke')).toBe('red')
    expect(svg.getAttribute('stroke-width')).toBe('1.5')
    expect(svg.getAttribute('data-testid')).toBe('reactive-icon')
    assertRenderedSvg(svg, 'arrow-right', { extraClass: 'initial' })

    setSize(48)
    setExtraClass('updated')
    flush()
    expect(svg.getAttribute('width')).toBe('48')
    expect(svg.getAttribute('height')).toBe('48')
    expect(svg.getAttribute('class')).toContain('updated')

    setMinimal(true)
    flush()
    assertRenderedSvg(svg, 'arrow-right', { minimal: true, extraClass: 'updated' })

    const Custom = createIcon('custom-shape', () => (
      <g class="grp" stroke-width="3" stroke-dasharray="4 2">
        <path d="M0 0h1" clip-rule="evenodd" />
      </g>
    ))
    const customContainer = document.createElement('div')
    document.body.appendChild(customContainer)
    const stopCustom = render(() => <Custom />, customContainer)
    expect(customContainer.querySelector('g')?.getAttribute('stroke-dasharray')).toBe('4 2')
    expect(customContainer.querySelector('path')?.getAttribute('clip-rule')).toBe('evenodd')
    stopCustom()
    customContainer.remove()
  })

  it('tree-shakes in a real Vite production build', async () => {
    const distDir = resolve(harnessDir, 'dist')
    try {
      await viteBuild({
        root: resolve(harnessDir, 'consumer'),
        plugins: [
          solid(),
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
