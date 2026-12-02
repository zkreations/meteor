import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildIncludableContent } from '../../build/core/create-core-includable.js'
import { buildSpriteContent } from '../../build/core/create-core-sprite.js'
import { buildPackageManifest } from '../../build/core/create-packages.js'
import {
  buildNamedExportsIndex,
  createIconIrFromMap,
  escapeXmlAttr,
  jsLiteral,
  mapConcurrent,
  nodeToMarkup,
  normalizeJsxAttrName,
  normalizeJsxNodes,
  toPascalCase,
} from '../../build/core/framework-utils.js'
import {
  createDraftIconMetadata,
  validateIconMetadata,
} from '../../build/core/icon-metadata-schema.js'
import { normalizeSvgContent } from '../../build/core/icons-pipeline.js'
import config from '../../build/icons.config.js'
import svgoConfig from '../../build/svgo.config.js'

const workspaceRoot = resolve(import.meta.dirname, '../..')

describe('build pipeline utilities', () => {
  it('converts icon names and JSX attribute names consistently', () => {
    expect(toPascalCase('alarm-clock')).toBe('AlarmClock')
    expect(toPascalCase('arrow-up-right')).toBe('ArrowUpRight')

    expect(normalizeJsxAttrName('class')).toBe('className')
    expect(normalizeJsxAttrName('stroke-width')).toBe('strokeWidth')
    expect(normalizeJsxAttrName('stroke-dasharray')).toBe('strokeDasharray')
    expect(normalizeJsxAttrName('d')).toBe('d')

    const normalized = normalizeJsxNodes([
      {
        tag: 'g',
        attrs: { 'class': 'grp', 'stroke-width': '2', 'clip-rule': 'evenodd' },
        children: [
          {
            tag: 'path',
            attrs: { 'd': 'M0 0h1', 'fill-rule': 'nonzero' },
          },
        ],
      },
    ])

    expect(normalized[0].attrs).toEqual({ className: 'grp', strokeWidth: '2', clipRule: 'evenodd' })
    expect(normalized[0].children[0].attrs).toEqual({ d: 'M0 0h1', fillRule: 'nonzero' })
  })

  it('serializes JS literals, XML markup, and named export barrels', () => {
    expect(jsLiteral({
      a: 1,
      b: ['x', true],
    })).toBe('{ "a": 1, "b": ["x", true] }')
    expect(escapeXmlAttr('a&b"c')).toBe('a&amp;b&quot;c')
    expect(nodeToMarkup({
      tag: 'circle',
      attrs: { cx: 12, cy: 12, r: 10 },
    })).toBe(
      '<circle cx="12" cy="12" r="10"></circle>',
    )
    expect(nodeToMarkup({
      tag: 'circle',
      attrs: { cx: 12, cy: 12, r: 10 },
    }, { selfClosing: true })).toBe(
      '<circle cx="12" cy="12" r="10"/>',
    )
    expect(buildNamedExportsIndex(['alarm-clock', 'hamlet'], 'js')).toBe(
      'export { default as AlarmClock } from \'./icons/alarm-clock.js\'\nexport { default as Hamlet } from \'./icons/hamlet.js\'\n',
    )
  })

  it('builds sprite and Blogger includable XML from in-memory IR without re-running SVGO', () => {
    const ir = createIconIrFromMap({
      star: {
        nodes: [
          {
            tag: 'path',
            attrs: { d: 'M12 1v22' },
          },
        ],
      },
    })

    const sprite = buildSpriteContent(ir.processed)
    expect(sprite).toBe(
      '<svg xmlns="http://www.w3.org/2000/svg"><symbol viewBox="0 0 24 24" id="star"><path d="M12 1v22"/></symbol></svg>',
    )

    const includable = buildIncludableContent(ir.processed)
    expect(includable).toContain('<b:includable id=\'@meteor\'>')
    expect(includable).toContain('<b:case value=\'star\'/><path d="M12 1v22"/>')
  })

  it('normalizes raw SVG via SVGO xast without external DOM parsers', () => {
    const raw = '<svg xmlns="http://www.w3.org/2000/svg" width="99"><path d="M 2 2 L 22 22"/></svg>'
    const { finalSvg, nodes, innerContent } = normalizeSvgContent(raw, 'sample', {
      svgoConfig,
      defaultSvgAttributes: config.defaultSvgAttributes,
    })

    expect(finalSvg).toContain('class="i i-sample"')
    expect(finalSvg).toContain('viewBox="0 0 24 24"')
    expect(finalSvg).not.toContain('width="99"')
    expect(nodes).toEqual([
      {
        tag: 'path',
        attrs: { d: 'm2 2 20 20' },
      },
    ])
    expect(innerContent).toBe('<path d="m2 2 20 20"/>')
  })

  it('merges package manifests and preserves order in mapConcurrent', async () => {
    const coreManifest = buildPackageManifest('core', config.packages)
    expect(coreManifest.name).toBe('meteor-icons')
    expect(coreManifest.types).toBe('src/esm/index.d.ts')
    expect(coreManifest.peerDependencies).toBeUndefined()

    const solidManifest = buildPackageManifest('solid', config.packages)
    expect(solidManifest.peerDependencies).toEqual({
      'solid-js': '>=2',
      '@solidjs/web': '>=2',
    })

    const svelteManifest = buildPackageManifest('svelte', config.packages)
    expect(svelteManifest.peerDependencies).toEqual({ svelte: '>=5' })

    const results = await mapConcurrent([1, 2, 3, 4], 2, async n => n * 10)
    expect(results).toEqual([10, 20, 30, 40])
  })

  it('passes `generate-svg.js --check` without mutating icons/ or racing with package reads', () => {
    const output = execFileSync(
      'node',
      ['./build/generate-svg.js', '--check'],
      {
        cwd: workspaceRoot,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    )
    expect(output).toBeDefined()
  })

  it('validates icon metadata schema and generates draft templates cleanly', () => {
    const draft = createDraftIconMetadata('sample-icon')
    expect(draft).toEqual({
      name: 'sample-icon',
      title: 'Sample Icon',
      categories: [],
      tags: [],
      keywords: [],
    })
    expect(validateIconMetadata(draft, 'sample-icon')).toEqual([
      'Empty or invalid array "categories"',
      'Empty or invalid array "tags"',
      'Empty or invalid array "keywords"',
    ])

    const valid = {
      name: 'sample-icon',
      title: 'Sample Icon',
      categories: ['ui'],
      tags: ['sample'],
      keywords: ['icon'],
    }
    expect(validateIconMetadata(valid, 'sample-icon')).toEqual([])
  })
})
