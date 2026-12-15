import { rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { AlarmClock as BarrelAlarmClock } from '@meteor-icons/react-native'
import AlarmClock from '@meteor-icons/react-native/icons/alarm-clock'
import ArrowRight from '@meteor-icons/react-native/icons/arrow-right'
import Hamlet from '@meteor-icons/react-native/icons/hamlet'
import Mobile from '@meteor-icons/react-native/icons/mobile'
import Tag from '@meteor-icons/react-native/icons/tag'
import React, { createRef } from 'react'
import { build as viteBuild } from 'vite'
import { describe, expect, it } from 'vitest'
import { createIcon } from '../../../../packages/react-native/src/create-icon.js'
import {
  assertBarrelExports,
  assertTreeShakenDist,
  getIconPathData,
  WORKSPACE_ROOT,
} from '../../_shared/contract-helpers.mjs'

const rnPkgDir = resolve(WORKSPACE_ROOT, 'packages/react-native')
const harnessDir = resolve(import.meta.dirname, '..')

function renderTree(element) {
  if (!element || typeof element !== 'object')
    return element
  if (typeof element.type === 'object' && element.type?.$$typeof === Symbol.for('react.forward_ref')) {
    const ref = Object.hasOwn(element.props || {}, 'ref')
      ? element.props.ref
      : null
    return renderTree(element.type.render(element.props, ref))
  }
  if (typeof element.type === 'function') {
    return renderTree(element.type(element.props))
  }
  const children = React.Children.toArray(element.props?.children).map(renderTree)
  return {
    type: element.type,
    props: element.props,
    children,
  }
}

describe('@meteor-icons/react-native', () => {
  it('exports all icons in index.js and index.d.ts', () => {
    assertBarrelExports(rnPkgDir, { iconExt: 'js' })
  })

  it('renders react-native-svg primitives with defaults and no forced className', () => {
    const samples = [
      { name: 'arrow-right', Component: ArrowRight },
      { name: 'alarm-clock', Component: AlarmClock },
      { name: 'mobile', Component: Mobile },
      { name: 'tag', Component: Tag },
      { name: 'hamlet', Component: Hamlet },
    ]

    for (const sample of samples) {
      const tree = renderTree(React.createElement(sample.Component))
      expect(tree.type).toBe('RNSvg')
      expect(tree.props.width).toBe(24)
      expect(tree.props.height).toBe(24)
      expect(tree.props.viewBox).toBe('0 0 24 24')
      expect(tree.props.fill).toBe('none')
      expect(tree.props.stroke).toBe('currentColor')
      expect(tree.props.strokeWidth).toBe(2)
      expect(tree.props.strokeLinecap).toBe('round')
      expect(tree.props.strokeLinejoin).toBe('round')
      expect(tree.props.className).toBeUndefined()
      expect(tree.children.length).toBeGreaterThan(0)
    }

    expect(BarrelAlarmClock).toBe(AlarmClock)
  })

  it('forwards ref, custom props, stroke override, and nested g/path primitives', () => {
    const ref = createRef()
    const tree = renderTree(
      React.createElement(ArrowRight, {
        ref,
        size: 40,
        color: '#222',
        stroke: '#f00',
        strokeWidth: 1.5,
        className: 'text-white',
        testID: 'rn-icon',
      }),
    )

    expect(tree.props.width).toBe(40)
    expect(tree.props.height).toBe(40)
    expect(tree.props.stroke).toBe('#f00')
    expect(tree.props.strokeWidth).toBe(1.5)
    expect(tree.props.className).toBe('text-white')
    expect(tree.props.testID).toBe('rn-icon')

    const Custom = createIcon('custom-shape', [
      {
        tag: 'g',
        attrs: { strokeWidth: '3' },
        children: [
          {
            tag: 'path',
            attrs: { d: 'M0 0h1' },
          },
        ],
      },
    ])
    expect(Custom.displayName).toBe('custom-shape')
    const customTree = renderTree(React.createElement(Custom))
    expect(customTree.children[0].type).toBe('RNG')
    expect(customTree.children[0].children[0].type).toBe('RNPath')
  })

  it('tree-shakes in a real Vite production build', async () => {
    const distDir = resolve(harnessDir, 'dist')
    try {
      await viteBuild({
        root: resolve(harnessDir, 'consumer'),
        resolve: {
          alias: {
            'react-native-svg': resolve(harnessDir, 'src/react-native-svg-stub.js'),
          },
        },
        logLevel: 'silent',
        build: {
          outDir: distDir,
          emptyOutDir: true,
        },
      })

      assertTreeShakenDist(distDir, {
        forbiddenSnippets: [
          getIconPathData('youtube'),
          'alarm-snooze',
          'youtube',
          'hamlet',
        ],
      })
    }
    finally {
      rmSync(distDir, { recursive: true, force: true })
    }
  })
})
