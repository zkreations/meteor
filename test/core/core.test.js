import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build as esbuild } from 'esbuild'
import { describe, expect, it } from 'vitest'
import { createIcons, Star } from '../../packages/core/src/esm/index.js'
import { toPascalCase } from '../../shared/icon-metadata-schema.js'

const workspaceRoot = resolve(import.meta.dirname, '../..')
const sourceIconsRoot = resolve(workspaceRoot, 'icons')
const coreRoot = resolve(workspaceRoot, 'packages/core')
const exportsRoot = resolve(coreRoot, 'exports')
const iconsRoot = resolve(coreRoot, 'icons')
const esmRoot = resolve(coreRoot, 'src/esm')

describe('core package contract', () => {
  const sourceSvgNames = readdirSync(sourceIconsRoot)
    .filter(file => file.endsWith('.svg'))
    .map(file => file.slice(0, -4))
    .sort()

  it('contains generated export files, raw icons, and TypeScript definitions for every icon', () => {
    for (const file of [
      'icons.json',
      'icons.svg',
      'icons.xml',
      'icons.js',
    ]) {
      expect(existsSync(resolve(exportsRoot, file))).toBe(true)
    }

    for (const file of [
      'index.js',
      'index.d.ts',
      'icons.js',
      'icons.d.ts',
      'create-icons.js',
      'create-icons.d.ts',
    ]) {
      expect(existsSync(resolve(esmRoot, file))).toBe(true)
    }

    const copiedSvgs = readdirSync(iconsRoot).filter(file => file.endsWith('.svg')).map(f => f.slice(0, -4)).sort()
    expect(copiedSvgs).toEqual(sourceSvgNames)

    const esmIconFiles = readdirSync(resolve(esmRoot, 'icons'))
    for (const name of sourceSvgNames) {
      expect(esmIconFiles).toContain(`${name}.js`)
      expect(esmIconFiles).toContain(`${name}.d.ts`)
    }
  })

  it('keeps icons.json, icons.svg, and icons.xml in 100% sync with icons/', () => {
    const iconsJson = JSON.parse(readFileSync(resolve(exportsRoot, 'icons.json'), 'utf8'))
    expect(Object.keys(iconsJson).sort()).toEqual(sourceSvgNames)

    for (const name of sourceSvgNames) {
      expect(Array.isArray(iconsJson[name].nodes)).toBe(true)
      expect(iconsJson[name].nodes.length).toBeGreaterThan(0)
    }

    const sprite = readFileSync(resolve(exportsRoot, 'icons.svg'), 'utf8')
    const symbolMatches = sprite.match(/<symbol\b/g) ?? []
    expect(symbolMatches.length).toBe(sourceSvgNames.length)
    expect(sprite).toContain('id="hamlet"')

    const includable = readFileSync(resolve(exportsRoot, 'icons.xml'), 'utf8')
    const caseMatches = includable.match(/<b:case\b/g) ?? []
    expect(caseMatches.length).toBe(sourceSvgNames.length)
    expect(includable).toContain('<b:includable id=\'@meteor\'>')
    expect(includable).toContain('<b:case value=\'hamlet\'/>')
  })

  it('exposes complete named exports in index.js and index.d.ts without importing the barrel', () => {
    const indexJs = readFileSync(resolve(esmRoot, 'index.js'), 'utf8')
    const indexDts = readFileSync(resolve(esmRoot, 'index.d.ts'), 'utf8')

    expect(indexJs).toContain('export { createIcons } from \'./create-icons.js\'')
    expect(indexDts).toContain('export type { IconName } from \'./icons.js\'')

    for (const name of sourceSvgNames) {
      const pascal = toPascalCase(name)
      const expectedLine = `export { default as ${pascal} } from './icons/${name}.js'`
      expect(indexJs).toContain(expectedLine)
      expect(indexDts).toContain(expectedLine)
    }
  })

  it('validates package.json exports targets exist on disk', () => {
    const pkg = JSON.parse(readFileSync(resolve(coreRoot, 'package.json'), 'utf8'))
    expect(existsSync(resolve(coreRoot, pkg.types))).toBe(true)
    expect(existsSync(resolve(coreRoot, pkg.exports['.'].default))).toBe(true)
    expect(existsSync(resolve(coreRoot, pkg.exports['.'].types))).toBe(true)
    expect(existsSync(resolve(coreRoot, pkg.exports['./icons'].default))).toBe(true)
    expect(existsSync(resolve(coreRoot, pkg.exports['./icons'].types))).toBe(true)
    expect(existsSync(resolve(coreRoot, pkg.exports['./browser'].default))).toBe(true)
  })

  it('returns safely without throwing in SSR/Node when document is undefined', () => {
    expect(typeof document).toBe('undefined')
    expect(() => createIcons({
      icons: { Star },
    })).not.toThrow()
    expect(() => createIcons({
      icons: { Star },
      attrs: { strokeWidth: 1.5 },
    })).not.toThrow()
  })

  it('tree-shakes ESM imports so bundling createIcons + Star excludes other 408 icons', async () => {
    const result = await esbuild({
      stdin: {
        contents: `import { createIcons, Star } from 'meteor-icons'\ncreateIcons({ icons: { Star } })`,
        resolveDir: workspaceRoot,
        loader: 'js',
      },
      alias: {
        'meteor-icons': resolve(esmRoot, 'index.js'),
      },
      bundle: true,
      minify: true,
      write: false,
      format: 'esm',
    })

    const coreIcons = JSON.parse(readFileSync(resolve(exportsRoot, 'icons.json'), 'utf8'))
    const starPath = coreIcons.star.nodes.find(node => node.tag === 'path')?.attrs?.d
    const youtubePath = coreIcons.youtube.nodes.find(node => node.tag === 'path')?.attrs?.d
    expect(starPath).toBeDefined()
    expect(youtubePath).toBeDefined()

    const code = result.outputFiles[0].text
    expect(code.length).toBeLessThan(3000)
    expect(code).toContain(starPath)
    expect(code).not.toContain(youtubePath)
    expect(code).not.toContain('i-hamlet')
  })
})
