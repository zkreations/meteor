import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import config from '../../build/config/icons.config.js'
import svgoConfig from '../../build/config/svgo.config.js'
import { compareAscii, mapConcurrent } from '../../build/pipeline/fs-utils.js'
import { createIconIrFromMap } from '../../build/pipeline/icons-ir.js'
import { syncIcons } from '../../build/pipeline/icons-sync.js'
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
const tempDirs = []

function makeTempDir() {
  const dir = mkdtempSync(join(tmpdir(), 'meteor-icons-build-test-'))
  tempDirs.push(dir)
  return dir
}

function writeNormalizedSampleIcon(iconsDir, name, pathD = 'M2 2h20v20H2z', withMeta = true) {
  const { finalSvg } = normalizeSvgContent(`<svg><path d="${pathD}"/></svg>`, name, {
    svgoConfig,
    defaultSvgAttributes: config.defaultSvgAttributes,
  })
  writeFileSync(join(iconsDir, `${name}.svg`), finalSvg, 'utf8')
  if (withMeta) {
    writeFileSync(join(iconsDir, `${name}.json`), JSON.stringify({
      name,
      title: name,
      categories: ['ui'],
      tags: ['shape'],
      keywords: ['box'],
    }), 'utf8')
  }
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop(), { recursive: true, force: true })
  }
})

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

  it('syncs and validates isolated icon directories in write and check modes', async () => {
    const root = makeTempDir()
    const iconsDir = join(root, 'icons')
    const outputDir = join(root, 'out')
    mkdirSync(iconsDir, { recursive: true })

    // Write mode normalizes raw SVGs, creates draft metadata, and removes orphan JSONs
    writeFileSync(join(iconsDir, 'sample-box.svg'), '<svg width="99"><path d="M2 2h20v20H2z"/></svg>', 'utf8')
    writeFileSync(join(iconsDir, 'orphan.json'), '{}', 'utf8')

    await syncIcons({ checkOnly: false, iconsDir, outputDir })
    expect(existsSync(join(iconsDir, 'orphan.json'))).toBe(false)
    expect(existsSync(join(iconsDir, 'sample-box.json'))).toBe(true)
    expect(existsSync(join(outputDir, config.jsonFilename))).toBe(true)

    // Draft metadata has empty arrays so --check must reject it
    await expect(syncIcons({ checkOnly: true, iconsDir, outputDir })).rejects.toThrow(/Invalid icon metadata/)

    // Valid metadata passes checkOnly
    writeNormalizedSampleIcon(iconsDir, 'sample-box')
    const res = await syncIcons({ checkOnly: true, iconsDir, outputDir })
    expect(res.iconNames).toEqual(['sample-box'])

    // Rejects unnormalized SVG
    writeFileSync(join(iconsDir, 'raw.svg'), '<svg width="40"><path d="M0 0h10"/></svg>', 'utf8')
    await expect(syncIcons({ checkOnly: true, iconsDir, outputDir })).rejects.toThrow(/not normalized/)
    rmSync(join(iconsDir, 'raw.svg'))

    // Rejects unexpected extra files
    writeFileSync(join(iconsDir, 'notes.txt'), 'stray', 'utf8')
    await expect(syncIcons({ checkOnly: true, iconsDir, outputDir })).rejects.toThrow(/Unexpected files/)
    rmSync(join(iconsDir, 'notes.txt'))

    // Rejects PascalCase collisions (a-1 and a1 both map to A1)
    writeNormalizedSampleIcon(iconsDir, 'a-1', 'M1 1h5')
    writeNormalizedSampleIcon(iconsDir, 'a1', 'M2 2h5')
    await expect(syncIcons({ checkOnly: true, iconsDir, outputDir })).rejects.toThrow(/PascalCase collision/)
  })

  it('rejects unknown CLI --only targets cleanly', () => {
    expect(() => execFileSync(
      'node',
      ['./build/index.js', '--only=unknown-target'],
      {
        cwd: workspaceRoot,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    )).toThrow(/Unknown build target "unknown-target"/)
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
