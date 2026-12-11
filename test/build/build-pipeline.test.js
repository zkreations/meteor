import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import config from '../../build/config/icons.config.js'
import svgoConfig from '../../build/config/svgo.config.js'
import { emitFrameworkPackage } from '../../build/pipeline/emit-framework.js'
import { compareAscii, mapConcurrent, syncDirectoryFiles, writeIfChanged } from '../../build/pipeline/fs-utils.js'
import { createIconIrFromMap, resolveIconIr } from '../../build/pipeline/icons-ir.js'
import { syncIcons, writeIconsJson } from '../../build/pipeline/icons-sync.js'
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
import {
  buildFigmaManifest,
  buildPluginConfigSource,
  buildPluginLinks,
  buildUiHtml,
} from '../../build/targets/figma.js'
import { buildMcpCatalogDataSource, buildMcpConfigSource } from '../../build/targets/mcp.js'
import { generatePackageManifests, syncPackageLicenses } from '../../build/targets/packages.js'
import { PACKAGE_README_CONFIGS } from '../../build/targets/readme-data.js'
import { buildReadme, generateReadmes } from '../../build/targets/readme.js'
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

  it('generates consistent READMEs including --i-color', () => {
    const coreReadme = buildReadme({
      ...PACKAGE_README_CONFIGS.core,
      dirKey: 'core',
      installPkg: config.packages.entries.core.name,
    })
    expect(coreReadme).toContain('packages/core/assets/cover.png')
    expect(coreReadme).toContain('`--i-color`')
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

  it('validates icon names in write mode and writes icons.json cleanly', async () => {
    const root = makeTempDir()
    const iconsDir = join(root, 'icons')
    const outputDir = join(root, 'out')
    mkdirSync(iconsDir, { recursive: true })

    writeFileSync(join(iconsDir, 'BadName.svg'), '<svg><path d="M0 0h10"/></svg>', 'utf8')
    await expect(syncIcons({ checkOnly: false, iconsDir, outputDir })).rejects.toThrow(/Invalid icon names/)
    rmSync(join(iconsDir, 'BadName.svg'))

    writeNormalizedSampleIcon(iconsDir, 'a-1', 'M1 1h5')
    writeNormalizedSampleIcon(iconsDir, 'a1', 'M2 2h5')
    await expect(syncIcons({ checkOnly: false, iconsDir, outputDir })).rejects.toThrow(/PascalCase collision/)

    await writeIconsJson(outputDir, {
      star: { nodes: [] },
    })
    expect(existsSync(join(outputDir, config.jsonFilename))).toBe(true)
  })

  it('detects drift in package manifests and READMEs under checkOnly without mutating files', async () => {
    const { readFileSync } = await import('node:fs')
    const root = makeTempDir()
    const getDirUrl = key => pathToFileURL(`${join(root, 'packages', key)}/`)

    await expect(generatePackageManifests({ checkOnly: true, getDirUrl })).rejects.toThrow(/Package manifests out of sync/)
    await expect(generateReadmes({ checkOnly: true, getDirUrl })).rejects.toThrow(/Package READMEs out of sync/)

    await generatePackageManifests({ checkOnly: false, getDirUrl })
    await generateReadmes({ checkOnly: false, getDirUrl })

    await expect(generatePackageManifests({ checkOnly: true, getDirUrl })).resolves.toBeUndefined()
    await expect(generateReadmes({ checkOnly: true, getDirUrl })).resolves.toBeUndefined()

    const corePkgPath = join(root, 'packages/core/package.json')
    const coreReadmePath = join(root, 'packages/core/README.md')
    writeFileSync(corePkgPath, '{"drifted":true}\n', 'utf8')
    writeFileSync(coreReadmePath, '# drifted\n', 'utf8')

    await expect(generatePackageManifests({ checkOnly: true, getDirUrl })).rejects.toThrow(/packages\/core\/package\.json \(out of date\)/)
    await expect(generateReadmes({ checkOnly: true, getDirUrl })).rejects.toThrow(/packages\/core\/README\.md \(out of date\)/)

    expect(readFileSync(corePkgPath, 'utf8')).toBe('{"drifted":true}\n')
    expect(readFileSync(coreReadmePath, 'utf8')).toBe('# drifted\n')
  })

  it('resolves IR directly from icons/ when no in-memory IR is provided and rejects empty --only', async () => {
    const ir = await resolveIconIr(null, { includeSvg: false })
    expect(ir.iconNames.length).toBeGreaterThan(400)
    expect(ir.iconNames).toContain('star')

    expect(() => execFileSync(
      'node',
      ['./build/index.js', '--only='],
      {
        cwd: workspaceRoot,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    )).toThrow(/Empty --only target list/)
  })

  it('writes files only when changed and prunes orphan entries in syncDirectoryFiles', async () => {
    const root = makeTempDir()
    const targetDir = join(root, 'icons')
    const filePath = join(targetDir, 'star.js')

    expect(await writeIfChanged(filePath, 'export default 1\n')).toBe(true)
    const past = new Date(Date.now() - 10_000)
    utimesSync(filePath, past, past)
    const { statSync } = await import('node:fs')
    const initialMtime = statSync(filePath).mtimeMs

    expect(await writeIfChanged(filePath, 'export default 1\n')).toBe(false)
    expect(statSync(filePath).mtimeMs).toBe(initialMtime)

    expect(await writeIfChanged(filePath, 'export default 2\n')).toBe(true)
    expect(readFileSync(filePath, 'utf8')).toBe('export default 2\n')

    writeFileSync(join(targetDir, 'stale.js'), 'old', 'utf8')
    mkdirSync(join(targetDir, 'stale-dir'), { recursive: true })
    writeFileSync(join(targetDir, 'stale-dir', 'nested.js'), 'old', 'utf8')

    await syncDirectoryFiles(targetDir, [
      ['star.js', 'export default 2\n'],
      ['home.js', 'export default 3\n'],
    ])

    expect(existsSync(join(targetDir, 'stale.js'))).toBe(false)
    expect(existsSync(join(targetDir, 'stale-dir'))).toBe(false)
    expect(readFileSync(join(targetDir, 'star.js'), 'utf8')).toBe('export default 2\n')
    expect(readFileSync(join(targetDir, 'home.js'), 'utf8')).toBe('export default 3\n')
  })

  it('emits framework icon leaves before barrel index and prunes removed icons', async () => {
    const root = makeTempDir()
    const srcDir = join(root, 'src')
    const iconsDir = join(srcDir, 'icons')
    mkdirSync(iconsDir, { recursive: true })
    writeFileSync(join(iconsDir, 'removed.astro'), '<old />', 'utf8')
    writeFileSync(join(iconsDir, 'removed.d.ts'), 'old', 'utf8')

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

    let leavesPresentWhenIndexBuilt = false
    await emitFrameworkPackage({
      label: 'Test',
      srcDirUrl: pathToFileURL(`${srcDir}/`),
      ext: 'astro',
      indexExt: 'js',
      typesImportPath: '../types.js',
      iconIr: ir,
      sharedFiles: { 'Icon.astro': '<svg><slot /></svg>' },
      buildIconSource: iconName => `<Icon name="${iconName}" />`,
      buildIndexSource: (names) => {
        leavesPresentWhenIndexBuilt = names.every((name) => {
          const hasAstro = existsSync(join(iconsDir, `${name}.astro`))
          const hasTypes = existsSync(join(iconsDir, `${name}.d.ts`))
          return hasAstro && hasTypes
        })
        return names.map(name => `export { default as ${toPascalCase(name)} } from './icons/${name}.astro'\n`).join('')
      },
    })

    expect(leavesPresentWhenIndexBuilt).toBe(true)
    expect(existsSync(join(iconsDir, 'removed.astro'))).toBe(false)
    expect(existsSync(join(iconsDir, 'removed.d.ts'))).toBe(false)
    expect(readFileSync(join(srcDir, 'index.js'), 'utf8')).toContain('./icons/star.astro')
  })

  it('generates figma manifest, links, package manifest, and dynamic UI HTML from config', () => {
    const figmaPkg = buildPackageManifest('figma', config.packages)
    expect(figmaPkg.name).toBe('@meteor-icons/figma')
    expect(figmaPkg.version).toBe(config.packages.defaults.version)
    expect(figmaPkg.private).toBe(true)
    expect(figmaPkg.main).toBeUndefined()
    expect(figmaPkg.exports).toBeUndefined()
    expect(figmaPkg.devDependencies).toEqual({ '@figma/plugin-typings': '1.143.0' })

    const figmaManifest = buildFigmaManifest()
    expect(figmaManifest.main).toBe('dist/code.js')
    expect(figmaManifest.ui).toBe('dist/ui.html')

    const links = buildPluginLinks()
    expect(links).toEqual({
      websiteUrl: 'https://meteoricons.com/',
      repoUrl: 'https://github.com/zkreations/meteor',
      issuesUrl: 'https://github.com/zkreations/meteor/issues',
      licenseUrl: 'https://github.com/zkreations/meteor/blob/main/LICENSE',
      license: 'MIT',
    })

    const pluginConfigSource = buildPluginConfigSource({ pluginName: 'Meteor Icons' })
    expect(pluginConfigSource).toContain('"iconPrefix":"meteor-icons"')
    expect(pluginConfigSource).toContain(`"size":${config.runtimeDefaults.size}`)
    expect(pluginConfigSource).toContain(`"strokeWidth":${config.runtimeDefaults.strokeWidth}`)

    const html = buildUiHtml({
      js: 'console.log(1)',
      css: 'body{}',
      iconCount: 512,
      pluginName: 'Meteor Icons',
      version: '9.9.9',
      links,
      icons: {
        search: '<svg class="search-icon"></svg>',
        info: '<svg></svg>',
        logo: '<svg class="info-logo"></svg>',
      },
    })
    expect(html).toContain('placeholder="Search 512 icons"')
    expect(html).toContain('v9.9.9')
    expect(html).toContain('https://github.com/zkreations/meteor/blob/main/LICENSE')
  })

  it('builds MCP catalog/config sources, preserves directories, and syncs LICENSE for public packages only', async () => {
    const catalogSrc = buildMcpCatalogDataSource(
      [
        { iconName: 'star', finalSvg: '<svg/>', innerContent: '<path/>' },
      ],
      {
        star: {
          title: 'Star',
          categories: ['ui'],
          tags: ['fav'],
          keywords: ['rate'],
        },
      },
    )
    expect(catalogSrc).toContain('"name":"star"')
    expect(catalogSrc).toContain('"svg":"<svg/>"')

    const mcpConfigSrc = buildMcpConfigSource()
    expect(mcpConfigSrc).toContain(`"version":"${config.packages.defaults.version}"`)
    expect(mcpConfigSrc).toContain('"angular"')
    expect(mcpConfigSrc).toContain('"react-native"')

    const root = makeTempDir()
    const targetDir = join(root, 'src')
    mkdirSync(join(targetDir, 'icons'), { recursive: true })
    writeFileSync(join(targetDir, 'icons', 'keep.js'), 'ok', 'utf8')
    writeFileSync(join(targetDir, 'obsolete.js'), 'old', 'utf8')

    await syncDirectoryFiles(targetDir, [
      ['index.js', 'export {}\n'],
    ], {
      preserve: ['icons'],
    })
    expect(existsSync(join(targetDir, 'obsolete.js'))).toBe(false)
    expect(existsSync(join(targetDir, 'icons', 'keep.js'))).toBe(true)

    const pkgRoot = makeTempDir()
    const getDirUrl = key => pathToFileURL(`${join(pkgRoot, 'packages', key)}/`)
    await generatePackageManifests({ checkOnly: false, getDirUrl })
    await syncPackageLicenses({ getDirUrl })

    expect(existsSync(join(pkgRoot, 'packages/core/LICENSE'))).toBe(true)
    expect(existsSync(join(pkgRoot, 'packages/mcp/LICENSE'))).toBe(true)
    expect(existsSync(join(pkgRoot, 'packages/figma/LICENSE'))).toBe(false)
  })
})
