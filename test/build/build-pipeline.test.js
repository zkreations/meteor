import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import config from '../../build/config/icons.config.js'
import svgoConfig from '../../build/config/svgo.config.js'
import { compareAscii, mapConcurrent } from '../../build/pipeline/fs-utils.js'
import { createIconIrFromMap } from '../../build/pipeline/icons-ir.js'
import { buildPackageManifest } from '../../build/pipeline/manifest-utils.js'
import {
  buildNamedExportsIndex,
  escapeXmlAttr,
  jsLiteral,
  nodeToMarkup,
  normalizeJsxAttrName,
  normalizeJsxNodes,
  normalizeSvgContent,
  serializeXastNode,
  toPascalCase,
} from '../../build/pipeline/svg-utils.js'
import { buildIncludableContent } from '../../build/targets/core/includable.js'
import { buildSpriteContent } from '../../build/targets/core/sprite.js'
import { PACKAGE_README_CONFIGS } from '../../build/targets/readme-data.js'
import { buildReadme } from '../../build/targets/readme.js'
import {
  createDraftIconMetadata,
  validateIconMetadata,
} from '../../shared/icon-metadata-schema.js'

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

  it('serializes JS literals, XML markup, and named export barrels safely', () => {
    expect(jsLiteral({
      a: 1,
      b: ['x', true],
    })).toBe('{ "a": 1, "b": ["x", true] }')
    expect(escapeXmlAttr('a&b"c\'<d>')).toBe('a&amp;b&quot;c&#39;&lt;d&gt;')
    expect(serializeXastNode({
      name: 'path',
      attributes: { d: 'M0 0', opacity: '0.5', label: '' },
      children: [],
    })).toEqual({
      tag: 'path',
      attrs: { d: 'M0 0', opacity: 0.5, label: '' },
    })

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

  it('merges package manifests cleanly and preserves order in mapConcurrent and compareAscii', async () => {
    const coreManifest = buildPackageManifest('core', config.packages)
    expect(coreManifest.name).toBe('meteor-icons')
    expect(coreManifest.types).toBe('src/esm/index.d.ts')
    expect(coreManifest.peerDependencies).toBeUndefined()

    const astroManifest = buildPackageManifest('astro', config.packages)
    expect('import' in astroManifest.exports['.']).toBe(false)
    expect(astroManifest.exports['.'].default).toBe('./src/index.js')

    const solidManifest = buildPackageManifest('solid', config.packages)
    expect(solidManifest.peerDependencies).toEqual({
      '@solidjs/web': '>=2',
      'solid-js': '>=2',
    })

    const svelteManifest = buildPackageManifest('svelte', config.packages)
    expect(svelteManifest.peerDependencies).toEqual({ svelte: '>=5' })

    expect(['z', 'a', 'b'].sort(compareAscii)).toEqual(['a', 'b', 'z'])
    const results = await mapConcurrent([1, 2, 3, 4], 2, async n => n * 10)
    expect(results).toEqual([10, 20, 30, 40])
  })

  it('passes `--only=svg --check` without mutating icons/ and skips SVG sync on `--only=packages`', () => {
    const svgCheckOutput = execFileSync(
      'node',
      ['./build/index.js', '--only=svg', '--check'],
      {
        cwd: workspaceRoot,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    )
    expect(svgCheckOutput).toContain('SVG files processed')

    const pkgOnlyOutput = execFileSync(
      'node',
      ['./build/index.js', '--only=packages'],
      {
        cwd: workspaceRoot,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    )
    expect(pkgOnlyOutput).not.toContain('SVG files processed')
    expect(pkgOnlyOutput).toContain('package.json files generated')
  })

  it('generates consistent READMEs including --i-color and keeps Solid runtime viewBox overridable', () => {
    const coreReadme = buildReadme({
      ...PACKAGE_README_CONFIGS.core,
      dirKey: 'core',
      installPkg: config.packages.entries.core.name,
    })
    expect(coreReadme).toContain('packages/core/assets/cover.png')
    expect(coreReadme).toContain('`--i-color`')

    const solidRuntime = readFileSync(resolve(workspaceRoot, 'build/targets/frameworks/runtimes/solid.jsx'), 'utf8')
    expect(solidRuntime.indexOf('viewBox={DEFAULTS.viewBox}')).toBeLessThan(solidRuntime.indexOf('{...rest}'))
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
